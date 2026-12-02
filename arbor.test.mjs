/**
 * Behavioural test for the Arbor timetable connector (worker/index.js).
 * Runs offline: env and the upstream fetch are mocked, so no secrets needed.
 *
 *   node arbor.test.mjs
 */
import worker from './worker/index.js';

const ctx = { waitUntil() {} };
const url = 'https://site.example/api/arbor/timetable';

async function call(env, requestUrl = url) {
  const res = await worker.fetch(new Request(requestUrl), env, ctx);
  return { status: res.status, body: await res.json() };
}

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures++;
    console.log(`FAIL ${name} :: ${detail}`);
  }
}

/* 1. nothing configured */
const none = await call({});
check('1 status 200', none.status === 200, none.status);
check('1 state unconfigured', none.body.state === 'unconfigured', none.body.state);
check('1 available false', none.body.available === false, JSON.stringify(none.body).slice(0, 200));
check(
  '1 names all four variables',
  JSON.stringify(none.body.missing) ===
    JSON.stringify(['ARBOR_SCHOOL_URL', 'ARBOR_APPLICATION_USERNAME', 'ARBOR_DPT_TOKEN', 'ARBOR_TIMETABLE_PATH']),
  JSON.stringify(none.body.missing)
);
check('1 reason names the path variable', /ARBOR_TIMETABLE_PATH is not set/.test(none.body.reason), none.body.reason);
check('1 reason says it does not guess', /does not guess/.test(none.body.reason), none.body.reason);
check('1 mapping unconfirmed', none.body.mapping && none.body.mapping.confirmed === false, JSON.stringify(none.body.mapping));

/* 2. credentials only, no path */
const noPath = await call({
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
});
check('2 state unconfigured', noPath.body.state === 'unconfigured', noPath.body.state);
check('2 only the path is missing', JSON.stringify(noPath.body.missing) === JSON.stringify(['ARBOR_TIMETABLE_PATH']), JSON.stringify(noPath.body.missing));
check('2 available false', noPath.body.available === false, noPath.body.available);
check('2 no default resource attempted', !noPath.body.resource, noPath.body.resource);
check('2 reason names ARBOR_TIMETABLE_PATH', /ARBOR_TIMETABLE_PATH/.test(noPath.body.reason), noPath.body.reason);

/* 3. fully configured */
let requested = null;
let authHeader = null;
globalThis.fetch = async (input, init) => {
  requested = String(input);
  authHeader = init && init.headers && init.headers.authorization;
  return new Response(
    JSON.stringify([
      { startTime: '09:00', subjectName: 'Further Maths', roomName: 'M12', staffName: 'Mr A' },
      { start_time: '10:10', subject: 'Physics', location: 'Lab 2', staff: 'Ms B' },
    ]),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
};
const full = await call({
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
  ARBOR_TIMETABLE_PATH: '/rest/timetable/sessions',
});
check('3 requested the configured path', requested === 'https://myschool.uk.arbor.sc/rest/timetable/sessions', requested);
check('3 basic auth built', authHeader === 'Basic ' + btoa('app:token'), authHeader);
check('3 state ok', full.body.state === 'ok', full.body.state);
check('3 available true', full.body.available === true, JSON.stringify(full.body).slice(0, 200));
check('3 two lessons', full.body.count === 2, full.body.count);
check(
  '3 first lesson mapped',
  full.body.lessons[0].time === '09:00' && full.body.lessons[0].subject === 'Further Maths' && full.body.lessons[0].room === 'M12',
  JSON.stringify(full.body.lessons[0])
);
check('3 fallback keys mapped', full.body.lessons[1].time === '10:10' && full.body.lessons[1].room === 'Lab 2', JSON.stringify(full.body.lessons[1]));
check('3 mapping unconfirmed', full.body.mapping.confirmed === false, JSON.stringify(full.body.mapping));
check('3 sampleKeys disclosed', Array.isArray(full.body.mapping.sampleKeys) && full.body.mapping.sampleKeys.includes('startTime'), JSON.stringify(full.body.mapping.sampleKeys));
check('3 mapping note mentions confirming', /confirm/i.test(full.body.mapping.note), full.body.mapping.note);

/* 4. host trailing slash and bare path are normalised */
requested = null;
await call({
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc/',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
  ARBOR_TIMETABLE_PATH: 'rest/timetable/sessions',
});
check('4 normalises host and path', requested === 'https://myschool.uk.arbor.sc/rest/timetable/sessions', requested);

/* 5. a full URL in the path variable is rejected, and nothing is fetched */
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls++;
  return new Response('[]', { status: 200 });
};
const asUrl = await call({
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
  ARBOR_TIMETABLE_PATH: 'https://other.example/rest/sessions',
});
check('5 full URL rejected', asUrl.body.state === 'invalid_config' && asUrl.body.available === false, JSON.stringify(asUrl.body).slice(0, 200));
check('5 full URL not fetched', fetchCalls === 0, fetchCalls);
check('5 reason names the variable', /ARBOR_TIMETABLE_PATH/.test(asUrl.body.reason), asUrl.body.reason);

/* 6. wrapper object, empty list and unrecognised payload */
const creds = {
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
  ARBOR_TIMETABLE_PATH: '/rest/timetable/sessions',
};

globalThis.fetch = async () => new Response(JSON.stringify({ sessions: [{ startTime: '09:00', subject: 'Maths' }] }), { status: 200 });
const wrapped = await call(creds);
check('6 wrapper detected', wrapped.body.wrapperKey === 'sessions' && wrapped.body.state === 'ok', JSON.stringify({ w: wrapped.body.wrapperKey, s: wrapped.body.state }));
check('6 wrapper lesson mapped', wrapped.body.lessons[0].subject === 'Maths', JSON.stringify(wrapped.body.lessons[0]));

globalThis.fetch = async () => new Response('[]', { status: 200 });
const empty = await call(creds);
check('6 empty is its own state', empty.body.state === 'empty' && empty.body.available === true, JSON.stringify({ s: empty.body.state, a: empty.body.available }));
check('6 empty note is honest', /empty timetable, not a missing connection/.test(empty.body.note || ''), empty.body.note);

globalThis.fetch = async () => new Response(JSON.stringify({ timetable: { monday: [] } }), { status: 200 });
const odd = await call(creds);
check('6 unrecognised not faked', odd.body.state === 'unrecognised' && odd.body.available === false, JSON.stringify({ s: odd.body.state, a: odd.body.available }));
check('6 unrecognised lists payload keys', JSON.stringify(odd.body.payloadKeys) === JSON.stringify(['timetable']), JSON.stringify(odd.body.payloadKeys));

/* 7. an ISO-only startAt becomes a clock time, not a raw timestamp */
globalThis.fetch = async () => new Response(JSON.stringify([{ startAt: '2026-11-30T09:15:00Z', subject: 'Maths' }]), { status: 200 });
const iso = await call(creds);
check('7 startAt formatted as a clock', iso.body.lessons[0].time === '09:15', iso.body.lessons[0].time);

/* 8. two arrays is ambiguous, never a silent empty timetable */
globalThis.fetch = async () =>
  new Response(JSON.stringify({ meta: [], sessions: [{ startTime: '09:00', subject: 'Maths' }] }), { status: 200 });
const twoArrays = await call(creds);
check('8 two arrays not read as empty', twoArrays.body.state === 'unrecognised' && twoArrays.body.available === false, JSON.stringify({ s: twoArrays.body.state, a: twoArrays.body.available, c: twoArrays.body.count }));
check('8 names the arrays', JSON.stringify(twoArrays.body.arrayKeys) === JSON.stringify(['meta', 'sessions']), JSON.stringify(twoArrays.body.arrayKeys));
check('8 refuses to invent a conclusion', /cannot tell which one is the timetable/.test(twoArrays.body.reason), twoArrays.body.reason);

/* 9. HTTP 200 with an HTML body is its own state, not an upstream 2xx error */
globalThis.fetch = async () => new Response('<html>login</html>', { status: 200, headers: { 'content-type': 'text/html' } });
const html200 = await call(creds);
check('9 non-JSON 200 state', html200.body.state === 'invalid_body', html200.body.state);
check('9 reports content type', html200.body.contentType === 'text/html', html200.body.contentType);
check('9 does not claim a non-2xx', !/did not answer 2xx/.test(html200.body.reason), html200.body.reason);

/* 10. caller query params are not forwarded to the MIS */
requested = null;
globalThis.fetch = async (input) => { requested = String(input); return new Response('[]', { status: 200 }); };
await call(creds, 'https://site.example/api/arbor/timetable?t=123&limit=5');
check('10 no query passthrough', requested === 'https://myschool.uk.arbor.sc/rest/timetable/sessions', requested);

/* 11. a string array is an error list, never fabricated lessons */
globalThis.fetch = async () => new Response(JSON.stringify(['unauthorised']), { status: 200 });
const strings = await call(creds);
check('11 string array not mapped', strings.body.state === 'unrecognised' && strings.body.available === false, JSON.stringify({ s: strings.body.state, c: strings.body.count }));
check('11 strings produce no lessons', !strings.body.lessons, JSON.stringify(strings.body.lessons));

/* 12. {errors:[…]} is named as a likely error list, not an empty timetable */
globalThis.fetch = async () => new Response(JSON.stringify({ errors: ['token expired'] }), { status: 200 });
const errors = await call(creds);
check('12 errors object not mapped', errors.body.state === 'unrecognised' && errors.body.available === false, JSON.stringify({ s: errors.body.state, a: errors.body.available }));
check('12 names the wrapper as suspect', errors.body.wrapperKey === 'errors' && /error list rather than a timetable/.test(errors.body.reason), errors.body.reason);

/* 13. JSON null is reported as null, not as "not JSON" */
globalThis.fetch = async () => new Response('null', { status: 200, headers: { 'content-type': 'application/json' } });
const nullBody = await call(creds);
check('13 null body state', nullBody.body.state === 'invalid_body', nullBody.body.state);
check('13 null body wording', /JSON body was null/.test(nullBody.body.reason), nullBody.body.reason);
check('13 does not say not-JSON', !/body was not JSON/.test(nullBody.body.reason), nullBody.body.reason);

/* 14. upstream error carries the path and the mapping flag */
globalThis.fetch = async () => new Response('nope', { status: 404 });
const upstream = await call({
  ARBOR_SCHOOL_URL: 'myschool.uk.arbor.sc',
  ARBOR_APPLICATION_USERNAME: 'app',
  ARBOR_DPT_TOKEN: 'token',
  ARBOR_TIMETABLE_PATH: '/rest/wrong',
});
check('14 reports upstream status', upstream.body.upstreamStatus === 404, upstream.body.upstreamStatus);
check('14 state upstream_error', upstream.body.state === 'upstream_error', upstream.body.state);
check('14 names the resource', upstream.body.resource === '/rest/wrong', upstream.body.resource);
check('14 keeps mapping flag', upstream.body.mapping && upstream.body.mapping.confirmed === false, JSON.stringify(upstream.body.mapping));

console.log(failures === 0 ? '\nALL ARBOR TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
