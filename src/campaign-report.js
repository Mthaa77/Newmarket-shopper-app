import { today } from './campaigns.js';

export const interactionMetrics = { view: 'Offer opens', save: 'Saves', share: 'WhatsApp share taps', map: 'Map taps' };
export const metrics = { ...interactionMetrics, claim: 'Pass claims', redeem: 'Staff-confirmed redemptions' };
export const placementTypes = {
  entrance: 'Entrance poster', counter: 'Tenant counter', whatsapp: 'WhatsApp campaign', other: 'Other placement',
};
export const placementId = value => typeof value === 'string' && /^[a-f0-9]{12}$/.test(value);

export function reportDays(end = today()) {
  if (typeof end !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(end) ||
      !Number.isFinite(Date.parse(end)) || new Date(end).toISOString().slice(0, 10) !== end) return [];
  const date = new Date(end + 'T12:00:00Z');
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() - (6 - index));
    return day.toISOString().slice(0, 10);
  });
}

export function reportRows(campaigns, placements, activity, campaignId = '') {
  const rows = [];
  const byCampaign = new Map();
  for (const placement of placements) {
    if (!byCampaign.has(placement.campaign)) byCampaign.set(placement.campaign, []);
    byCampaign.get(placement.campaign).push(placement);
  }
  for (const campaign of campaigns) {
    if (campaignId && campaign.id !== campaignId) continue;
    const sources = (byCampaign.get(campaign.id) || [])
      .map(p => ({ id: p.id, title: p.label, type: placementTypes[p.type] }));
    for (const source of [{ id: 'direct', title: 'Direct / untagged', type: '' }, ...sources]) {
      const counts = Object.fromEntries(Object.keys(metrics).map(metric => [
        metric, activity[`${campaign.id}:${source.id}:${metric}`] || 0,
      ]));
      rows.push({ campaign, source, counts });
    }
  }
  return rows;
}

function csvCell(value) {
  const text = String(value ?? '');
  const escaped = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + escaped.replace(/"/g, '""') + '"';
}

export function reportCsv(rows, starts, ends, storeName) {
  const cells = [
    ['Week starts (SAST)', 'Week ends (SAST)', 'Campaign ID', 'Campaign', 'Store', 'Placement', 'Channel', ...Object.values(metrics)],
    ...rows.map(({ campaign, source, counts }) => [
      starts, ends, campaign.id, campaign.title, storeName(campaign.store), source.title, source.type,
      ...Object.keys(metrics).map(metric => counts[metric]),
    ]),
  ];
  return cells.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
