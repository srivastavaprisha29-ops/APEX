export class ResourceError extends Error {
 constructor(code,cause){super(code,{cause});this.name='ResourceError';this.code=code;}
}
export async function fetchJson(url,{fetcher=fetch,timeout=8000}={}){
 try{
  const response=await fetcher(url,{signal:AbortSignal.timeout(timeout)});
  if(!response.ok) throw new ResourceError('HTTP_FAILURE');
  try{return await response.json()}catch(error){throw new ResourceError('INVALID_JSON',error)}
 }catch(error){if(error instanceof ResourceError)throw error;throw new ResourceError('NETWORK_FAILURE',error)}
}
export function reportFailure(component,operation,error,logger=console){
 logger.error(JSON.stringify({level:'error',component,operation,code:error instanceof ResourceError?error.code:'OPERATION_FAILED'}));
}
