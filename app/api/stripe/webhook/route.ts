import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/app/lib/firebase";

const VALOR_MENSAL_PADRAO = 78;

function extrairEmpresaId(metadata: Stripe.Metadata | null | undefined): string {
  if (!metadata) return "";
  return typeof metadata.empresaId === "string" ? metadata.empresaId.trim() : "";
}

export async function POST(req: NextRequest) {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!stripeSecretKey || !webhookSecret) {
    console.error(
      "[Stripe Webhook] STRIPE_SECRET_KEY ou STRIPE_WEBHOOK_SECRET não configurados."
    );
    return NextResponse.json(
      { error: "Configuração do webhook do Stripe incompleta." },
      { status: 500 }
    );
  }

  const assinaturaHeader = req.headers.get("stripe-signature");
  if (!assinaturaHeader) {
    return NextResponse.json(
      { error: "Cabeçalho stripe-signature ausente." },
      { status: 400 }
    );
  }

  const rawBody = await req.text();
  const stripe = new Stripe(stripeSecretKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      assinaturaHeader,
      webhookSecret
    );
  } catch (err) {
    console.error("[Stripe Webhook] Falha na validação da assinatura:", err);
    return NextResponse.json(
      { error: "Assinatura do webhook inválida." },
      { status: 400 }
    );
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const empresaId = extrairEmpresaId(session.metadata);

      if (empresaId) {
        await setDoc(
          doc(db, "empresas", empresaId),
          {
            assinatura: {
              ativa: true,
              status: "active",
              valorMensal: VALOR_MENSAL_PADRAO,
              stripeCustomerId:
                typeof session.customer === "string" ? session.customer : "",
              stripeSubscriptionId:
                typeof session.subscription === "string"
                  ? session.subscription
                  : "",
              atualizadoEm: new Date().toISOString(),
            },
          },
          { merge: true }
        );
      }
    }

    if (event.type === "customer.subscription.updated") {
      const subscription = event.data.object as Stripe.Subscription;
      const empresaId = extrairEmpresaId(subscription.metadata);

      if (empresaId) {
        const ativa =
          subscription.status === "active" || subscription.status === "trialing";

        await setDoc(
          doc(db, "empresas", empresaId),
          {
            assinatura: {
              ativa,
              status: subscription.status,
              valorMensal: VALOR_MENSAL_PADRAO,
              stripeCustomerId:
                typeof subscription.customer === "string"
                  ? subscription.customer
                  : "",
              stripeSubscriptionId: subscription.id,
              atualizadoEm: new Date().toISOString(),
            },
          },
          { merge: true }
        );
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const empresaId = extrairEmpresaId(subscription.metadata);

      if (empresaId) {
        await setDoc(
          doc(db, "empresas", empresaId),
          {
            assinatura: {
              ativa: false,
              status: subscription.status,
              valorMensal: VALOR_MENSAL_PADRAO,
              stripeCustomerId:
                typeof subscription.customer === "string"
                  ? subscription.customer
                  : "",
              stripeSubscriptionId: subscription.id,
              atualizadoEm: new Date().toISOString(),
            },
          },
          { merge: true }
        );
      }
    }

    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const empresaId = extrairEmpresaId(invoice.parent?.subscription_details?.metadata);

      if (empresaId) {
        await setDoc(
          doc(db, "empresas", empresaId),
          {
            assinatura: {
              ativa: false,
              status: "past_due",
              valorMensal: VALOR_MENSAL_PADRAO,
              atualizadoEm: new Date().toISOString(),
            },
          },
          { merge: true }
        );
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error("[Stripe Webhook] Erro ao processar evento:", err);
    return NextResponse.json(
      { error: "Erro interno ao processar evento do Stripe." },
      { status: 500 }
    );
  }
}