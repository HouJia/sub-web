import { CONSTANTS } from '@/config/constants';
import { formatVersion } from '@/utils/formatters';

/**
 * 后端版本检查服务
 */
export class BackendService {
  /**
   * 获取后端版本信息
   * @param {Object} $axios - Axios实例
   * @param {string} backend - 后端转换地址
   * @returns {Promise<string>} 版本信息
   */
  static async getBackendVersion($axios, backend = CONSTANTS.DEFAULT_BACKEND) {
    // 去掉查询参数和末尾的 /sub，得到版本 API 路径
    const versionApiUrl = backend.split(/[?#]/)[0].replace(/\/+$/, '').replace(/\/sub$/i, '') + "/version";

    for (const endpoint of [versionApiUrl, versionApiUrl + ".txt"]) {
      try {
        const { data } = await $axios.get(endpoint, {headers:{Accept:'text/plain, */*'}})
        if (typeof data === 'string' && data.trim() && !/^\s*</.test(data)) {
          return formatVersion(data.replace(/^SubConverter-Extended\s+/i, ''))
        }
      } catch { /* 部分部署只提供纯文本版本端点 */ }
    }
    return ''
  }
}
