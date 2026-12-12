export type Kind = 'fixa' | 'variavel';
export type Entry = { id: string; month: string; category: string; label: string; cents: number; state: 'previsto' | 'pago' };
export const groups = [
  { key:'Ocupação', kind:'fixa', labels:['Aluguel do imóvel comercial','Energia elétrica','Água e esgoto','IPTU e taxas de funcionamento'] },
  { key:'Comunicação e tecnologia', kind:'fixa', labels:['Internet','Telefonia','ERP e emissão de notas','Nuvem e backup','Rastreador'] },
  { key:'Serviços profissionais', kind:'fixa', labels:['Assessoria contábil e fiscal','Seguro e segurança'] },
  { key:'Impostos e folha', kind:'variavel', labels:['Impostos sobre vendas','Encargos e folha variável'] },
  { key:'Operação e logística', kind:'variavel', labels:['Combustível e entregas','Taxas de cartão e banco','Embalagens e suprimentos'] },
  { key:'Manutenção e uso interno', kind:'variavel', labels:['Manutenção','Copa e alimentação','Limpeza e higiene','Escritório e papelaria'] },
  { key:'Comercial', kind:'variavel', labels:['Promoções e publicidade'] },
] as const;
export const categories = groups.flatMap(g => g.labels.map(label => ({ name:label as string, group:g.key as string, kind:g.kind as Kind })));
export const brl = (cents: number) => new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'}).format(cents / 100);
export function toCents(input:string) {
  const s = input.trim().replace(/^R\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s)) return null;
  const [major,minor=''] = s.replace(/\./g,'').split(',');
  const value = Number(major) * 100 + Number(minor.padEnd(2,'0'));
  return Number.isSafeInteger(value) && value > 0 && value <= 99999999999 ? value : null;
}
export function monthNow() {
  const parts = new Intl.DateTimeFormat('en', { timeZone:'America/Fortaleza', year:'numeric', month:'2-digit' }).formatToParts();
  return parts.find(x=>x.type==='year')!.value + '-' + parts.find(x=>x.type==='month')!.value;
}
const validMonth = (s: unknown) => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export function isEntry(value:unknown):value is Entry {
  if (!value || typeof value !== 'object') return false;
  const e=value as Entry;
  return typeof e.id==='string' && validMonth(e.month) && categories.some(c=>c.name===e.category) && typeof e.label==='string' && e.label.trim().length>0 && e.label.length<=100 && Number.isSafeInteger(e.cents) && e.cents>0 && e.cents<=99999999999 && (e.state==='previsto'||e.state==='pago');
}
type Seed = Pick<Entry,'label'|'category'|'cents'>;
export function readImport(raw: string):Seed[] {
  const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(lines.shift()?.trim()!=='categoria;descricao;valor' || lines.length<1 || lines.length>250) throw new Error('Use um CSV com até 250 linhas e o cabeçalho categoria;descricao;valor.');
  return lines.map((line,i)=>{
    const [category,label,amount,...extra]=line.split(';').map(v=>v.trim());
    const cents=toCents(amount??'');
    if(extra.length || !categories.some(c=>c.name===category) || !label || label.length>100 || cents===null) throw new Error('Revise categoria, descrição e valor na linha '+(i+2)+'.');
    return {category,label,cents};
  });
}
export function summarize(rows: Entry[]) {
  let fixed=0, variable=0, paid=0, open=0;
  const byGroup=new Map<string,number>();
  rows.forEach(e=>{
    const def=categories.find(c=>c.name===e.category);
    if(!def)return;
    if(def.kind==='fixa') fixed+=e.cents; else variable+=e.cents;
    if(e.state==='pago') paid+=e.cents; else open+=e.cents;
    byGroup.set(def.group,(byGroup.get(def.group)??0)+e.cents);
  });
  return {fixed,variable,total:fixed+variable,paid,open,byGroup:[...byGroup].sort((a,b)=>b[1]-a[1])};
}
