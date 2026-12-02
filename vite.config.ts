import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		port: 8500,
		proxy: {
			'/api': {
				target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
				changeOrigin: true,
			},
			'/events': {
				target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
				changeOrigin: true,
				ws: true,
			},
			'/overlays': {
				target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
				changeOrigin: true,
			},
			'/overlay': {
				target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:8000',
				changeOrigin: true,
			}
		}
	}
});
