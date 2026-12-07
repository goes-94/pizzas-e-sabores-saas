import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

const PRICE_ID_PADRAO = "price_1Uk9aOACMcKS7wjSdAkpNb5T";
const PRODUCT_ID_PADRAO = "prod_VlgyJOR78DdD5u";

export async function POST(req: NextRequest) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();

    if (!stripeSecretKey) {
      return NextResponse.json(
        { error: "STRIPE_SECRET_KEY não configurada no servidor." },
        { status: 500 }
      );
    }

    const stripe = new Stripe(stripeSecretKey);
    const body = (await req.json().catch(() => ({}))) as {
      empresaId?: unknown;
      email?: unknown;
      priceId?: unknown;
    };

    const empresaId =
      typeof body.empresaId === "string" ? body.empresaId.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";

    const priceIdSolicitado =
      typeof body.priceId === "string" ? body.priceId.trim() : "";

    const priceId =
      process.env.STRIPE_PRICE_ID_UNIDADE?.trim() ||
      priceIdSolicitado ||
      PRICE_ID_PADRAO;

    const productId =
      process.env.STRIPE_PRODUCT_ID_UNIDADE?.trim() || PRODUCT_ID_PADRAO;

    const origem = req.nextUrl.origin;
    const queryEmpresa = empresaId
      ? `&empresa=${encodeURIComponent(empresaId)}`
      : "";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ...(email ? { customer_email: email } : {}),
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      metadata: {
        empresaId,
        productId,
      },
      subscription_data: {
        metadata: {
          empresaId,
          productId,
        },
      },
      success_url: `${origem}/painel?assinatura=sucesso${queryEmpresa}`,
      cancel_url: `${origem}/painel?assinatura=cancelada${queryEmpresa}`,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "O Stripe não retornou a URL de checkout." },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (error) {
    console.error("[Stripe Checkout] Erro ao criar sessão de assinatura:", error);
    return NextResponse.json(
      { error: "Não foi possível iniciar o checkout da assinatura." },
      { status: 500 }
    );
  }
}