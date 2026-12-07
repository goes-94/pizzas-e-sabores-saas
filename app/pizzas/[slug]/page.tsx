import { notFound } from "next/navigation";
import { PIZZAS } from "@/data/pizzas";
import PizzaDetalheCliente from "@/components/PizzaDetalheCliente";

interface PizzaDetalhePageProps {
  params: Promise<{ slug: string }>;
}

export default async function PizzaDetalhePage({
  params,
}: PizzaDetalhePageProps) {
  const { slug } = await params;
  const pizza = PIZZAS.find((item) => item.slug === slug);

  if (!pizza) {
    notFound();
  }

  return <PizzaDetalheCliente pizzaBase={pizza} />;
}