import { defineConfig } from 'vite';

export default defineConfig({
	server: {
		watch: {
			usePolling: true,
			interval: 300,
		},
		proxy: {
			'/api': {
				target: 'http://127.0.0.1:8788',
				configure: (proxy) => {
					proxy.on('proxyReq', (proxyRequest, request) => {
						const host = request.headers.host;
						if (host) {
							proxyRequest.setHeader('X-Forwarded-Host', host);
						}
					});
				},
			},
			'/__local': 'http://127.0.0.1:8788',
		},
	},
});
