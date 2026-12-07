export type Receita = { id: string, marca: string, linha: string, cor: string, embalagem: string }
export type Resultado = {
  receita: string, quantidade: number, base: string, baseCentavos: number, basesTotal: number,
  pigmentosTotal: number, markup: number, unitario: number, total: number, mlTotal: number,
  pigmentos: { nome: string, mlPorLata: number, mlTotal: number }[]
}
export type Mistura = { id: string, receita: Receita, cotacao: Resultado, precoUnitario: number }
export type Cliente = { nome: string, contato: string, endereco: string, observacoes: string }
export type Pedido = { id: number, fechado: boolean, itens: Mistura[], cliente: Cliente }
export const dinheiro = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})
export const subtotal = (item: Mistura) => item.precoUnitario * item.cotacao.quantidade
export const totalPedido = (pedido: Pedido) => pedido.itens.reduce((soma, item) => soma + subtotal(item), 0)
export const nomePedido = (pedido: Pedido) => 'Pedido #' + pedido.id + (pedido.cliente.nome ? ' · ' + pedido.cliente.nome : '')
