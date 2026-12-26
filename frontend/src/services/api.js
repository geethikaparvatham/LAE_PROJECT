import axios from 'axios'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL !== undefined && import.meta.env.VITE_API_BASE_URL !== ''
    ? import.meta.env.VITE_API_BASE_URL
    : import.meta.env.PROD
    ? ''
    : 'http://127.0.0.1:8000'

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

/**
 * Synchronously extract a readable error message from an Axios error object.
 */
export function extractApiError(err) {
  if (axios.isCancel(err)) {
    return null
  }
  if (err.response?.data && !(err.response.data instanceof Blob)) {
    const data = err.response.data
    if (typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail
    }
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error
    }
  }
  if (err.code === 'ECONNABORTED') {
    return 'The calculation timed out. Please try a simpler or lower-degree equation.'
  }
  if (!err.response) {
    const target = API_BASE_URL || window.location.origin
    return `Unable to reach the FastAPI backend at ${target}. Ensure the backend server is running.`
  }
  return 'An unexpected error occurred while communicating with the backend server.'
}

/**
 * Async variant that also decodes JSON error bodies returned as Blobs (e.g. /api/graph/generate).
 */
export async function extractApiErrorAsync(err) {
  if (axios.isCancel(err)) return null
  if (err.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text()
      const parsed = JSON.parse(text)
      if (typeof parsed.detail === 'string' && parsed.detail.trim()) {
        return parsed.detail
      }
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error
      }
    } catch {
      // fall through to generic message
    }
  }
  return extractApiError(err)
}

export async function checkHealth() {
  const { data } = await apiClient.get('/api/health')
  return data
}

export async function fetchExamples() {
  const { data } = await apiClient.get('/api/examples')
  return data
}

/** POST /api/analysis/analyze */
export async function analyzeEquation(equation, signal) {
  const { data } = await apiClient.post('/api/analysis/analyze', { equation }, { signal })
  return data
}

/** POST /api/solver/solve */
export async function solveEquation(equation, signal) {
  const { data } = await apiClient.post('/api/solver/solve', { equation }, { signal })
  return data
}

/** POST /api/modelling/convert */
export async function modelExpression({ expression, solveResulting = true }, signal) {
  const { data } = await apiClient.post(
    '/api/modelling/convert',
    { expression, solve_resulting: solveResulting },
    { signal },
  )
  return data
}

/** POST /api/verification/verify */
export async function verifyRoots({ equation, roots = null }, signal) {
  const payload = { equation }
  if (Array.isArray(roots)) {
    payload.roots = roots
  }
  const { data } = await apiClient.post('/api/verification/verify', payload, { signal })
  return data
}

/** POST /api/graph (interactive JSON curve points + separated real/complex roots) */
export async function fetchGraphData({ equation, xMin = null, xMax = null, numPoints = 600 }, signal) {
  const payload = { equation, num_points: numPoints }
  if (xMin !== null && xMin !== '' && Number.isFinite(Number(xMin))) {
    payload.x_min = Number(xMin)
  }
  if (xMax !== null && xMax !== '' && Number.isFinite(Number(xMax))) {
    payload.x_max = Number(xMax)
  }
  const { data } = await apiClient.post('/api/graph', payload, { signal })
  return data
}

/** POST /api/graph/generate (Matplotlib PNG image Blob + metadata headers) */
export async function generateGraphImage({ equation, xMin = null, xMax = null, numPoints = 800 }, signal) {
  const payload = { equation, num_points: numPoints }
  if (xMin !== null && xMin !== '' && Number.isFinite(Number(xMin))) {
    payload.x_min = Number(xMin)
  }
  if (xMax !== null && xMax !== '' && Number.isFinite(Number(xMax))) {
    payload.x_max = Number(xMax)
  }
  const response = await apiClient.post('/api/graph/generate', payload, {
    responseType: 'blob',
    signal,
  })
  return {
    blob: response.data,
    realRootsCount: Number(response.headers['x-real-roots-count'] ?? NaN),
    complexRootsCount: Number(response.headers['x-complex-roots-count'] ?? NaN),
    plotRange: response.headers['x-plot-range'] || null,
  }
}

export default apiClient
