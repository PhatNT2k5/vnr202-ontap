import { handleSync } from './_handler.js'
import { storeFromEnv } from './_store.js'

const store = storeFromEnv(process.env)

export async function GET(request: Request): Promise<Response> {
  return handleSync(request, store)
}
export async function POST(request: Request): Promise<Response> {
  return handleSync(request, store)
}
export async function PUT(request: Request): Promise<Response> {
  return handleSync(request, store)
}
