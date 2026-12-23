import { request } from '@neural/shared/http';
import { getObjectValueByPath } from '@neural/shared/utils/object';
import { usePageNeuralStore } from '@neural/store';
import type { DataSource } from '@neural/types';

/**
 * 请求数据源并返回解析后的数据
 * JSON 类型直接解析 json 字符串；HTTP 类型按配置发起请求
 * @param source 数据源配置
 * @param params 额外请求参数，同名字段覆盖数据源自身参数（如容器上配置的请求参数）
 * @returns JSON 数据或 HTTP 响应数据，非 JSON 响应返回原文
 */
export async function fetchDataSource(
  source: DataSource,
  params: Record<string, string> = {},
  options: { signal?: AbortSignal } = {}
): Promise<unknown> {
  if (source.type === 'json') {
    if (!source.json) return null;
    let data: unknown;
    try {
      data = JSON.parse(source.json);
    } catch {
      throw new Error('JSON 数据源解析失败');
    }
    // 与 HTTP 数据源一致：JSON 数据源也可配置 responseField 解析对应字段
    return source.responseField
      ? getObjectValueByPath(data as Record<string, any>, source.responseField, data)
      : data;
  }

  const method = (source.method || 'GET').toUpperCase();
  if (!source.url) throw new Error('HTTP 数据源未配置请求地址');
  const { baseUrl = '', header: commonHeader = {} } = usePageNeuralStore().requestConfig;
  // 相对地址拼接公共基础路径，绝对地址直接使用；基于当前站点 origin 补全
  const requestUrl = /^https?:\/\//i.test(source.url)
    ? source.url
    : `${baseUrl.replace(/\/+$/, '')}/${source.url.replace(/^\/+/, '')}`;
  const url = new URL(requestUrl, window.location.origin);
  // 公共请求头 + 数据源自身请求头（同名时以数据源配置为准）
  const headers: Record<string, string> = { ...commonHeader, ...source.headers };
  const requestParams = { ...source.params, ...params };

  let body: string | undefined;
  if (method === 'GET' || method === 'HEAD') {
    Object.entries(requestParams).forEach(([key, value]) => url.searchParams.append(key, value));
  } else {
    body = JSON.stringify(requestParams);
    if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const data = await request<unknown>(url.toString(), {
    method,
    headers,
    ...(body ? { body } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });

  // 配置了响应字段则取对应路径的数据，否则返回完整响应
  return source.responseField
    ? getObjectValueByPath(data as Record<string, any>, source.responseField, data)
    : data;
}
