import { Pedido } from "../lib/pedidosFirestore";

export interface MetricasPedidos {
  totalPedidos: number;
  pendentesQtd: number;
  entreguesQtd: number;
  canceladosQtd: number;
  valorArrecadado: number; // Pedidos entregues
  valorPendente: number;   // Pedidos pendentes
  valorCancelado: number;  // Pedidos cancelados
  valorBrutoTotal: number; // Soma geral de todos os pedidos
}

export function calcularMetricasPedidos(pedidos: Pedido[]): MetricasPedidos {
  let pendentesQtd = 0;
  let entreguesQtd = 0;
  let canceladosQtd = 0;

  let valorArrecadado = 0;
  let valorPendente = 0;
  let valorCancelado = 0;
  let valorBrutoTotal = 0;

  for (const pedido of pedidos) {
    const valor = Number(pedido.valor) || 0;
    valorBrutoTotal += valor;

    const statusNormalizado = (pedido.status || "").trim().toLowerCase();

    if (statusNormalizado === "entregue") {
      entreguesQtd += 1;
      valorArrecadado += valor;
    } else if (statusNormalizado === "cancelado") {
      canceladosQtd += 1;
      valorCancelado += valor;
    } else {
      pendentesQtd += 1;
      valorPendente += valor;
    }
  }

  return {
    totalPedidos: pedidos.length,
    pendentesQtd,
    entreguesQtd,
    canceladosQtd,
    valorArrecadado,
    valorPendente,
    valorCancelado,
    valorBrutoTotal,
  };
}