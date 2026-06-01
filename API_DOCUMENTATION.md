# ProxyHub Rotating Proxy Gateway API

## Overview

ProxyHub provides a powerful rotating proxy gateway that automatically selects and rotates proxies from your configured pools.

## Base URL

```
http://103.47.225.31:3002
```

## Authentication

All API requests require authentication via NextAuth session cookies.

## Endpoints

### 1. Get Rotated Proxy

Retrieve a proxy from a pool using the configured rotation strategy.

**Endpoint:** `GET /api/rotate/:poolId`

**Parameters:**
- `poolId` (path, required): The ID of the proxy pool
- `session` (query, optional): Session key for sticky session strategy

**Example Request:**

```bash
# Basic rotation
curl http://103.47.225.31:3002/api/rotate/POOL_ID

# With sticky session
curl http://103.47.225.31:3002/api/rotate/POOL_ID?session=user123
```

**Success Response (200):**

```json
{
  "success": true,
  "proxy": {
    "id": "clx...",
    "ip": "192.168.1.1",
    "port": 8080,
    "type": "HTTP",
    "country": "US",
    "url": "http://192.168.1.1:8080",
    "username": "user",
    "password": "pass"
  },
  "strategy": "ROUND_ROBIN",
  "poolName": "Production Pool",
  "sessionKey": "user123",
  "expiresAt": "2026-06-01T08:45:30.000Z"
}
```

**Error Responses:**

```json
// Pool not found (404)
{
  "error": "Pool not found"
}

// Pool inactive (403)
{
  "error": "Pool is inactive"
}

// No active proxies (404)
{
  "error": "No active proxies in pool"
}

// Max sessions reached (429)
{
  "error": "Max concurrent sessions reached"
}
```

## Rotation Strategies

### 1. Round Robin
Rotates proxies in sequential order. Each request gets the next proxy in the list.

```bash
curl http://103.47.225.31:3002/api/rotate/POOL_ID
```

### 2. Random
Selects a random proxy for each request.

```bash
curl http://103.47.225.31:3002/api/rotate/POOL_ID
```

### 3. Sticky Session
Returns the same proxy for the same session key until timeout expires.

```bash
# First request - assigns proxy
curl http://103.47.225.31:3002/api/rotate/POOL_ID?session=user123

# Subsequent requests - returns same proxy
curl http://103.47.225.31:3002/api/rotate/POOL_ID?session=user123
```

**Session Timeout:** Configurable per pool (default: 3600 seconds)

### 4. Least Used
Selects the proxy with the fewest active sessions.

```bash
curl http://103.47.225.31:3002/api/rotate/POOL_ID
```

## Usage Examples

### Node.js

```javascript
const axios = require('axios');

async function getProxy(poolId, sessionKey = null) {
  const url = `http://103.47.225.31:3002/api/rotate/${poolId}`;
  const params = sessionKey ? { session: sessionKey } : {};
  
  try {
    const response = await axios.get(url, { params });
    const { proxy } = response.data;
    
    // Use proxy
    console.log(`Using proxy: ${proxy.url}`);
    
    return proxy;
  } catch (error) {
    console.error('Failed to get proxy:', error.response?.data);
    throw error;
  }
}

// Usage
getProxy('POOL_ID', 'user123');
```

### Python

```python
import requests

def get_proxy(pool_id, session_key=None):
    url = f"http://103.47.225.31:3002/api/rotate/{pool_id}"
    params = {"session": session_key} if session_key else {}
    
    try:
        response = requests.get(url, params=params)
        response.raise_for_status()
        
        data = response.json()
        proxy = data['proxy']
        
        # Use proxy
        print(f"Using proxy: {proxy['url']}")
        
        return proxy
    except requests.exceptions.RequestException as e:
        print(f"Failed to get proxy: {e}")
        raise

# Usage
get_proxy('POOL_ID', 'user123')
```

### cURL with Proxy

```bash
# Get proxy
PROXY_DATA=$(curl -s http://103.47.225.31:3002/api/rotate/POOL_ID)
PROXY_URL=$(echo $PROXY_DATA | jq -r '.proxy.url')

# Use proxy for request
curl -x $PROXY_URL https://api.example.com/data
```

## Pool Configuration

### Create Pool

Via UI: Dashboard → Pools → Create Pool

**Configuration Options:**
- **Name:** Pool identifier
- **Description:** Optional description
- **Strategy:** ROUND_ROBIN | RANDOM | STICKY_SESSION | LEAST_USED
- **Status:** ACTIVE | INACTIVE
- **Session Timeout:** Seconds (default: 3600)
- **Max Concurrent Sessions:** Number (default: 100)

### Assign Proxies

Via UI: Dashboard → Pools → [Pool] → Assign Proxies

Select proxies from your Proxy Management to add to the pool.

## Statistics

Track pool performance via Dashboard:

- **Active Sessions:** Current active proxy sessions
- **Total Requests:** Lifetime rotation requests
- **Success Rate:** Percentage of successful rotations
- **Rotations Today:** Daily rotation count

## Rate Limits

- **Max Concurrent Sessions:** Configurable per pool (default: 100)
- **Session Timeout:** Configurable per pool (default: 3600s)

## Best Practices

1. **Use Sticky Sessions** for user-specific workflows
2. **Monitor Success Rate** to detect proxy issues
3. **Set appropriate timeouts** based on your use case
4. **Use LEAST_USED** for balanced load distribution
5. **Keep pools ACTIVE** only when needed
6. **Assign multiple proxies** per pool for redundancy

## Troubleshooting

### "Pool not found"
- Verify pool ID is correct
- Check pool exists in Dashboard → Pools

### "Pool is inactive"
- Enable pool in Dashboard → Pools → Edit → Status: ACTIVE

### "No active proxies in pool"
- Assign proxies to pool
- Verify proxies are ACTIVE status
- Test proxies in Proxy Management

### "Max concurrent sessions reached"
- Increase `maxConcurrentSessions` in pool config
- Clean up expired sessions (automatic)
- Use multiple pools for high traffic

## Support

For issues or questions, contact your ProxyHub administrator.
