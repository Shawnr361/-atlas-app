import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * ATLAS Write File Test v2 — tries different auth methods and endpoints.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const appId = Deno.env.get("BASE44_APP_ID") || req.headers.get("Base44-App-Id");
    const serviceToken = req.headers.get("Base44-Service-Authorization"); // "Bearer xxx"
    const userToken = req.headers.get("Authorization"); // "Bearer xxx"
    const serverUrl = req.headers.get("Base44-Api-Url") || "https://base44.app";

    const results = [];
    const testContent = '// ATLAS test';

    // Test with USER token (not service token)
    const userHeaders = {
      'Authorization': userToken || '',
      'X-App-Id': appId || '',
      'Content-Type': 'application/json',
    };

    // Test with SERVICE token + on-behalf-of
    const serviceHeaders = {
      'Authorization': serviceToken || '',
      'X-App-Id': appId || '',
      'on-behalf-of': userToken || '',
      'Content-Type': 'application/json',
    };

    // 1. GET app with user token
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}`, { method: 'GET', headers: userHeaders });
      results.push({ test: 'GET app (user token)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'GET app (user token)', error: e.message }); }

    // 2. GET app with service token + on-behalf-of
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}`, { method: 'GET', headers: serviceHeaders });
      results.push({ test: 'GET app (service + on-behalf-of)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'GET app (service + on-behalf-of)', error: e.message }); }

    // 3. PUT /api/apps/{appId}/files with service token
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}/files`, {
        method: 'PUT', headers: serviceHeaders,
        body: JSON.stringify({ path: 'src/lib/_atlas_test.js', content: testContent }),
      });
      results.push({ test: 'PUT /files (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'PUT /files (service)', error: e.message }); }

    // 4. PATCH /api/apps/{appId}/files with service token
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}/files`, {
        method: 'PATCH', headers: serviceHeaders,
        body: JSON.stringify({ path: 'src/lib/_atlas_test.js', content: testContent }),
      });
      results.push({ test: 'PATCH /files (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'PATCH /files (service)', error: e.message }); }

    // 5. GET /api/apps/{appId}/files to see if it lists files
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}/files`, { method: 'GET', headers: serviceHeaders });
      results.push({ test: 'GET /files (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'GET /files (service)', error: e.message }); }

    // 6. POST /api/apps/{appId} (instead of PATCH)
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}`, {
        method: 'POST', headers: serviceHeaders,
        body: JSON.stringify({ components: { '_atlas_test': { code: testContent } } }),
      });
      results.push({ test: 'POST app (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'POST app (service)', error: e.message }); }

    // 7. PUT /api/apps/{appId}/source-code
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}/source-code`, {
        method: 'PUT', headers: serviceHeaders,
        body: JSON.stringify({ path: 'src/lib/_atlas_test.js', content: testContent }),
      });
      results.push({ test: 'PUT /source-code (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'PUT /source-code (service)', error: e.message }); }

    // 8. GET /api/apps/{appId}/source-code
    try {
      const res = await fetch(`${serverUrl}/api/apps/${appId}/source-code`, { method: 'GET', headers: serviceHeaders });
      results.push({ test: 'GET /source-code (service)', status: res.status, body: (await res.text()).substring(0, 300) });
    } catch (e) { results.push({ test: 'GET /source-code (service)', error: e.message }); }

    return Response.json({ success: true, appId, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});