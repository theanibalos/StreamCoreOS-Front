import type { ApiResponse } from './common';

export type OverlayPermission =
	| 'read'
	| 'chat.write'
	| 'moderation'
	| 'polls'
	| 'rewards'
	| 'channel.manage'
	| 'ads.manage'
	| 'shoutouts'
	| 'spotify';

export interface OverlayTokenData {
	id: string;
	name: string;
	token: string;
	permissions: OverlayPermission[];
	created_at: string;
}

export interface ListOverlayTokensData {
	tokens: OverlayTokenData[];
}

export type ListOverlayTokensResponse = ApiResponse<ListOverlayTokensData>;
export type OverlayTokenResponse = ApiResponse<OverlayTokenData>;
export type RevokeOverlayTokenResponse = ApiResponse<{ revoked: boolean }>;
