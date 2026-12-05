import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';

import { useStatusStore } from '@/routes/_lib/stores/status-store';

class ApiClient {
  private readonly instance: AxiosInstance;

  constructor(baseURL: string) {
    this.instance = axios.create({ baseURL, withCredentials: true });
    this.instance.interceptors.request.use(this.onRequest);
    this.instance.interceptors.response.use(undefined, this.onResponseError);
  }

  private onRequest = (config: InternalAxiosRequestConfig) => {
    const isFile =
      config.data instanceof Blob || config.data instanceof FormData;
    if (!isFile && !config.headers.has('Content-Type')) {
      config.headers.set('Content-Type', 'application/json');
    }
    return config;
  };

  private onResponseError = (error: AxiosError) => {
    if (
      error.response?.status === 401 &&
      !String(error.config?.url).startsWith('/unlock')
    ) {
      useStatusStore.getState().refresh();
    }
    return Promise.reject(error);
  };

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.instance.get<T>(url, config);
    return response.data;
  }

  async post<T>(
    url: string,
    body?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.instance.post<T>(url, body, config);
    return response.data;
  }

  async put<T>(
    url: string,
    body?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.instance.put<T>(url, body, config);
    return response.data;
  }

  async patch<T>(
    url: string,
    body?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const response = await this.instance.patch<T>(url, body, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.instance.delete<T>(url, config);
    return response.data;
  }
}

export const api = new ApiClient('/api');
