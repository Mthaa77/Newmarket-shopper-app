const track = `
  local function track(totals, daily, campaign, source, event, retention)
    redis.call('HINCRBY', totals, campaign .. ':' .. event, 1)
    redis.call('HINCRBY', daily, campaign .. ':' .. source .. ':' .. event, 1)
    redis.call('EXPIRE', daily, retention)
  end
`;

export const configurePass = `
  local raw = redis.call('HGET', KEYS[1], ARGV[1])
  if not raw then return 'missing' end
  local campaign = cjson.decode(raw)
  if campaign.status ~= 'submitted' and campaign.status ~= 'approved' then return 'inactive' end
  local held = redis.call('ZCOUNT', KEYS[2], '(' .. ARGV[2], '+inf')
  local redeemed = tonumber(redis.call('HGET', KEYS[3], ARGV[1]) or 0)
  if tonumber(ARGV[3]) < held + redeemed then return 'below-stock-used' end
  campaign.passLimit = tonumber(ARGV[3])
  campaign.revision = (campaign.revision or 0) + 1
  redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(campaign))
  if KEYS[4] then
    redis.call('LPUSH', KEYS[4], ARGV[4])
    redis.call('LTRIM', KEYS[4], 0, 1999)
  end
  return 'ok'
`;

export const reservePass = track + `
  local campaignId, day, now, code = ARGV[1], ARGV[2], tonumber(ARGV[3]), ARGV[4]
  local raw = redis.call('HGET', KEYS[1], campaignId)
  if not raw then return {'inactive'} end
  local campaign = cjson.decode(raw)
  local limit = tonumber(campaign.passLimit or 0)
  if limit <= 0 or campaign.status ~= 'approved' or day < campaign.start or day > campaign['end'] then
    return {'inactive'}
  end
  local pointer = redis.call('GET', KEYS[4]) or ''
  if pointer ~= ARGV[6] then return {'retry'} end
  if pointer ~= '' then
    local previous = redis.call('GET', KEYS[5])
    if previous then
      local pass = cjson.decode(previous)
      if pass.redeemedAt or pass.expiresAt > now then return {'ok', previous} end
    end
  end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
  local used = tonumber(redis.call('HGET', KEYS[3], campaignId) or 0)
  if redis.call('ZCARD', KEYS[2]) + used >= limit then return {'sold-out'} end
  if redis.call('EXISTS', KEYS[6]) == 1 then return {'retry'} end
  if ARGV[11] == '1' then
    local tries = redis.call('INCR', KEYS[9])
    if tries == 1 then redis.call('EXPIRE', KEYS[9], 600) end
    if tries > 12 then return {'rate-limit'} end
  end
  local expires = math.min(now + tonumber(ARGV[7]), tonumber(ARGV[8]))
  if expires <= now then return {'inactive'} end
  local record = cjson.encode({code=code, campaign=campaignId, store=campaign.store,
    source=ARGV[5], holder=ARGV[10], expiresAt=expires})
  redis.call('SET', KEYS[6], record, 'EX', 86400)
  redis.call('SET', KEYS[4], code, 'EX', ARGV[9])
  redis.call('ZADD', KEYS[2], expires, code)
  redis.call('EXPIRE', KEYS[2], 86400)
  track(KEYS[7], KEYS[8], campaignId, ARGV[5], 'claim', ARGV[9])
  return {'ok', record}
`;

export const redeemPass = track + `
  local store, credential, code, campaignId = ARGV[1], ARGV[2], ARGV[3], ARGV[4]
  if redis.call('HGET', KEYS[1], ARGV[9] or store) ~= credential then return {'unauthorized'} end
  local raw = redis.call('GET', KEYS[2])
  if not raw then return {'missing'} end
  local pass = cjson.decode(raw)
  if pass.store ~= store then return {'wrong-store'} end
  if pass.campaign ~= campaignId then return {'missing'} end
  if pass.redeemedAt then
    if pass.redemptionRequest == ARGV[8] then return {'ok', raw} end
    return {'already-redeemed', raw}
  end
  local now = tonumber(ARGV[5])
  if pass.expiresAt <= now or not redis.call('ZSCORE', KEYS[4], code) then return {'expired'} end
  local campaign = redis.call('HGET', KEYS[3], campaignId)
  if not campaign then return {'inactive'} end
  campaign = cjson.decode(campaign)
  if campaign.status ~= 'approved' or not campaign.passLimit or campaign.passLimit <= 0 or
      ARGV[6] < campaign.start or ARGV[6] > campaign['end'] then return {'inactive'} end
  pass.redeemedAt = now
  pass.redemptionRequest = ARGV[8]
  pass.redeemedBy = ARGV[9]
  local updated = cjson.encode(pass)
  redis.call('SET', KEYS[2], updated, 'EX', ARGV[7])
  redis.call('ZREM', KEYS[4], code)
  redis.call('HINCRBY', KEYS[5], campaignId, 1)
  track(KEYS[6], KEYS[7], campaignId, pass.source, 'redeem', ARGV[7])
  return {'ok', updated}
`;
