import type { Connect, Plugin } from 'vite'
import { consultar } from './consulta'

const atender: Connect.NextHandleFunction = (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (!url.pathname.startsWith('/api/tintometria/')) return next()
  function enviar(status: number, dados: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(dados))
  }
  if (req.method !== 'GET') return enviar(405, { erro: 'Use GET.' })
  const { status, dados } = consultar(url)
  enviar(status, dados)
}

export function simuladorTintometrico(): Plugin {
  return { name: 'simulador-tintometrico', configureServer(server) { server.middlewares.use(atender) },
    configurePreviewServer(server) { server.middlewares.use(atender) } }
}

