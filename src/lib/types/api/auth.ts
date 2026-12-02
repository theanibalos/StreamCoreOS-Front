import type { ApiResponse } from './common';

export interface OAuthStartResponse extends ApiResponse<Record<string, unknown>> {}
export interface OAuthCallbackResponse extends ApiResponse<Record<string, unknown>> {}

export interface ScopesData {
	connected: boolean;
	required?: string[];
	granted?: string[];
	missing?: string[];
}

export type ScopesResponse = ApiResponse<ScopesData>;

export interface BotUserData {
	id: string;
	login: string;
	name: string;
}

export interface BotStatusData {
	configured: boolean;
	connected: boolean;
	ready: boolean;
	user: BotUserData | null;
	scopes: string[];
	expires_at: string | null;
	auth_mode: 'device' | 'auth_code';
	last_error: string;
	lifecycle_error?: string | null;
	authorization_revision?: number;
}

export type BotStatusResponse = ApiResponse<BotStatusData>;

export interface BotLoginData {
	mode: 'device' | 'auth_code';
	url: string;
	code?: string;
	expires_in?: number;
}

export type BotLoginResponse = ApiResponse<BotLoginData>;

export interface DeviceLoginData {
	mode: 'device' | 'authorization_code';
	url: string;
	code?: string;
	expires_in?: number;
}

export type DeviceLoginResponse = ApiResponse<DeviceLoginData>;
