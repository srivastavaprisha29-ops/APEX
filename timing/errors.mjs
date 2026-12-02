export function timingError(code,message,status) {
 return Response.json({error:message,code},{status,headers:{'Cache-Control':'no-store'}});
}
export function logTimingFailure(operation,error,logger=console) {
 logger.error(JSON.stringify({level:'error',component:'timing',operation,code:'TIMING_UNAVAILABLE',errorType:error instanceof TypeError?'TypeError':error instanceof RangeError?'RangeError':'Error'}));
}
