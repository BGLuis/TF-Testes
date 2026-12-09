import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://api:3000';
const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || '1m';
const OUT_FILE = __ENV.OUT_FILE || '';

export const options = {
  vus: VUS,
  duration: DURATION,
};

function futureDate(daysAhead = 15) {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}

export function setup() {
  const servicesRes = http.get(`${BASE_URL}/services`);
  if (servicesRes.status !== 200) {
    throw new Error(`Falha ao obter /services no setup: status=${servicesRes.status}`);
  }

  const services = servicesRes.json();
  if (!Array.isArray(services) || services.length === 0) {
    throw new Error('Nenhum serviço retornado por GET /services');
  }

  const serviceId = services[0].id;
  const date = futureDate(15);
  const targetSlot = `${date}T13:00:00.000Z`;

  // Garante ao menos um agendamento ativo na data para exercer o cálculo de conflitos (RN04)
  // sem gerar 409 Conflict artificial em execuções subsequentes no mesmo banco
  const availRes = http.get(
    `${BASE_URL}/appointments/availability?serviceId=${serviceId}&date=${date}`,
  );
  const availSlots = availRes.status === 200 ? availRes.json('availableSlots') : [];
  if (Array.isArray(availSlots) && availSlots.includes(targetSlot)) {
    http.post(
      `${BASE_URL}/appointments`,
      JSON.stringify({
        customerName: 'Seed Load Test',
        customerContact: 'loadtest@agendafacil.local',
        serviceId,
        scheduledAt: targetSlot,
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  }

  return { serviceId, date };
}

export default function (data) {
  const url = `${BASE_URL}/appointments/availability?serviceId=${data.serviceId}&date=${data.date}`;
  const res = http.get(url);

  check(res, {
    'status é 200': (r) => r.status === 200,
    'retorna availableSlots': (r) => {
      try {
        return Array.isArray(r.json('availableSlots'));
      } catch {
        return false;
      }
    },
  });
}

export function handleSummary(data) {
  const durationMetric = data.metrics.http_req_duration?.values || {};
  const reqsMetric = data.metrics.http_reqs?.values || {};
  const failedMetric = data.metrics.http_req_failed?.values || {};

  const summaryReport = {
    config: {
      baseUrl: BASE_URL,
      endpoint: 'GET /appointments/availability',
      vus: VUS,
      duration: DURATION,
      executedAt: new Date().toISOString(),
    },
    metrics: {
      avgResponseTimeMs: Number((durationMetric.avg || 0).toFixed(2)),
      p95ResponseTimeMs: Number((durationMetric['p(95)'] || 0).toFixed(2)),
      minResponseTimeMs: Number((durationMetric.min || 0).toFixed(2)),
      maxResponseTimeMs: Number((durationMetric.max || 0).toFixed(2)),
      requestsPerSecond: Number((reqsMetric.rate || 0).toFixed(2)),
      totalRequests: reqsMetric.count || 0,
      errorRatePercent: Number(((failedMetric.rate || 0) * 100).toFixed(4)),
    },
  };

  const outputs = {
    stdout:
      `\n=== Resumo k6 (${VUS} VUs / ${DURATION}) ===\n` +
      `Endpoint: GET /appointments/availability\n` +
      `Total de requisições: ${summaryReport.metrics.totalRequests}\n` +
      `Tempo médio (avg):    ${summaryReport.metrics.avgResponseTimeMs} ms\n` +
      `Percentil 95 (p95):   ${summaryReport.metrics.p95ResponseTimeMs} ms\n` +
      `RPS (req/s):          ${summaryReport.metrics.requestsPerSecond}\n` +
      `Taxa de erros:        ${summaryReport.metrics.errorRatePercent}%\n`,
  };

  if (OUT_FILE) {
    outputs[OUT_FILE] = JSON.stringify(summaryReport, null, 2);
  }

  return outputs;
}
