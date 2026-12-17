import { ofetch, type FetchOptions } from 'ofetch';

/** 请求错误信息：HTTP 状态码 / 业务状态码 / 错误提示 */
export interface HttpErrorPayload {
  /** http 状态码 */
  status: string;
  /** 业务状态码 */
  code: string;
  /** 错误信息提示 */
  message: string;
}

/**
 * 自定义响应处理：
 * 响应符合业务约定时返回处理后的数据（走 resolve），
 * 不符合时返回 HttpErrorPayload（统一弹出提示并中断本次请求）
 */
export type HttpResponseHandler = (response: unknown, status: string) => unknown;

/** 请求错误：继承 Error，调用方可按 error.message 取提示，也可读取状态码 */
export class HttpRequestError extends Error implements HttpErrorPayload {
  /** http 状态码 */
  status: string;
  /** 业务状态码 */
  code: string;

  constructor(payload: HttpErrorPayload) {
    super(payload.message);
    this.name = 'HttpRequestError';
    this.status = payload.status;
    this.code = payload.code;
  }
}

/** 自定义响应处理函数：由宿主经渲染层 props 注入，未注入时直接返回原始响应 */
let responseHandler: HttpResponseHandler | undefined;
/** 统一错误提示：由渲染层注入确认框，未注入时降级为控制台提示 */
let errorPrompt: ((payload: HttpErrorPayload) => void) | undefined;

/** 写入自定义响应处理函数 */
export function setHttpResponseHandler(handler?: HttpResponseHandler) {
  responseHandler = handler;
}

/** 注入统一错误提示（渲染层确认框），未注入时仅打印日志 */
export function setHttpErrorPrompt(prompt?: (payload: HttpErrorPayload) => void) {
  errorPrompt = prompt;
}

/** 判断响应处理结果是否为错误信息 */
export function isHttpErrorPayload(value: unknown): value is HttpErrorPayload {
  if (!value || typeof value !== 'object') return false;
  const { status, code, message } = value as Partial<HttpErrorPayload>;
  return typeof status === 'string' && typeof code === 'string' && typeof message === 'string';
}

/** 统一错误提示：优先走渲染层确认框，未挂载时仅打印日志 */
function notifyError(payload: HttpErrorPayload) {
  if (errorPrompt) {
    errorPrompt(payload);
    return;
  }
  console.warn(`[Neural] 请求失败：${payload.status} ${payload.code} ${payload.message}`);
}

/** 从 ofetch 抛出的异常中提取统一错误信息：状态码取 HTTP 状态，业务码 / 提示优先取响应体 */
function toErrorPayload(error: unknown): HttpErrorPayload {
  const err = error as {
    status?: number;
    statusText?: string;
    message?: string;
    response?: { status?: number };
    data?: unknown;
  };
  const statusCode = err.response?.status ?? err.status;
  const body =
    err.data && typeof err.data === 'object' ? (err.data as Record<string, unknown>) : {};

  const message =
    typeof body.message === 'string' && body.message ? body.message : err.message || '请求失败';

  return {
    status: statusCode ? String(statusCode) : '',
    code: body.code != null ? String(body.code) : '',
    message,
  };
}

/**
 * 发起 HTTP 请求
 * 成功响应交由自定义响应处理判定：返回业务数据时原样 resolve；
 * 返回 { status, code, message } 时统一弹出提示并 reject 该错误信息
 * @param url 请求地址
 * @param options ofetch 请求配置
 * @returns 业务数据（已按自定义响应处理转换）
 */
export async function request<T = unknown>(url: string, options: FetchOptions = {}): Promise<T> {
  let response: unknown;
  let status = '';

  try {
    // 关闭默认重试：失败交由调用方按业务提示处理
    const raw = await ofetch.raw(url, { retry: 0, ...options });
    response = raw._data;
    status = String(raw.status);
  } catch (error) {
    const payload = toErrorPayload(error);
    notifyError(payload);
    throw new HttpRequestError(payload);
  }

  if (!responseHandler) return response as T;

  const result = await responseHandler(response, status);
  if (isHttpErrorPayload(result)) {
    notifyError(result);
    throw new HttpRequestError(result);
  }
  return result as T;
}
