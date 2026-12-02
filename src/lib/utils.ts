import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export async function copyToClipboard(text: string): Promise<boolean> {
	if (typeof window === 'undefined') return false;

	// 1. Try navigator.clipboard if in a secure context (https / localhost)
	if (navigator.clipboard && window.isSecureContext) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {}
	}

	// 2. Fallback to hidden textarea with document.execCommand('copy') for unsecure contexts (http://192.168.x.x, etc.)
	try {
		const textArea = document.createElement('textarea');
		textArea.value = text;
		textArea.style.position = 'fixed';
		textArea.style.left = '-999999px';
		textArea.style.top = '-999999px';
		textArea.setAttribute('readonly', '');
		textArea.style.opacity = '0';
		document.body.appendChild(textArea);
		textArea.focus();
		textArea.select();
		const successful = document.execCommand('copy');
		document.body.removeChild(textArea);
		if (successful) return true;
	} catch {}

	return false;
}

export type WithoutChildrenOrChild<T> = Omit<T, 'children' | 'child'>;
export type WithElementRef<T> = T & { ref?: Element | null };
