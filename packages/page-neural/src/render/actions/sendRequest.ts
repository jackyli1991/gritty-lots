import { nodeTypes } from '@neural/data/const';
import { request } from '@neural/shared/http';
import { getObjectValueByPath } from '@neural/shared/utils/object';
import { usePageNeuralStore } from '@neural/store';

import { runAction } from './run';
import { getNextAction, type NextAction } from './utils';

/** 发送请求配置：请求字段与数据源保持一致 */
export interface SendRequestModel {
  /** 请求地址 */
  url?: string;
  /** HTTP 方法，默认 GET */
  method?: string;
  /** 请求头：与公共请求头合并，同名以自身配置为准 */
  headers?: Record<string, string>;
  /** 请求参数：GET / HEAD 拼到查询串，其余方法作为 JSON 请求体 */
  params?: Record<string, string>;
  /** 响应字段：配置后只取该路径下的数据 */
  responseField?: string;
}

/**
 * 请求地址补全：绝对地址直接使用，相对地址拼接公共基础路径
 * @param path 动作配置中的请求地址
 * @returns 完整请求地址
 */
function resolveRequestUrl(path: string): string {
  const { baseUrl = '' } = usePageNeuralStore().requestConfig;
  const requestUrl = /^https?:\/\//i.test(path)
    ? path
    : `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
  return new URL(requestUrl, window.location.origin).toString();
}

/** 沿子按钮继续执行下一步动作（请求成功 / 请求失败） */
function runChildAction(action: NextAction, childType: string, data?: Record<string, any>) {
  runAction(getNextAction(`${childType}:${action.targetId}`), data);
}

/**
 * 发送请求动作：按动作配置发起 HTTP 请求
 * 成功继续「请求成功」子按钮连接的动作，失败继续「请求失败」子按钮连接的动作
 * 请求错误的统一提示由 http 公共方法处理，此处只负责流程分支
 * @param action 动作节点（data 为请求配置）
 * @param data 触发动作时的上下文数据（如表格行数据）
 */
export async function invokeSendRequestAction(action: NextAction, data?: Record<string, any>) {
  const model = action.data as SendRequestModel;
  const method = (model?.method || 'GET').toUpperCase();
  const isQueryMethod = method === 'GET' || method === 'HEAD';

  // 未配置请求地址时直接走失败分支
  if (!model?.url) {
    console.warn('[Neural] 发送请求动作未配置请求地址');
    runChildAction(action, nodeTypes.cancelButton, data);
    return;
  }

  try {
    const response = await request<unknown>(resolveRequestUrl(model.url), {
      method,
      headers: { ...usePageNeuralStore().requestConfig.header, ...model.headers },
      ...(isQueryMethod ? { query: model.params } : { body: model.params ?? {} }),
    });

    // 配置了响应字段则取对应路径的数据，否则使用完整响应
    const responseData = model.responseField
      ? getObjectValueByPath(response as Record<string, any>, model.responseField, response)
      : response;

    runChildAction(action, nodeTypes.confirmButton, { ...data, response: responseData });
  } catch {
    runChildAction(action, nodeTypes.cancelButton, data);
  }
}
