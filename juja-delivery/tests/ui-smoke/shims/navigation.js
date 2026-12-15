export const useRouter = () => ({ push: h => window.__LOG.nav.push(h), replace: h => window.__LOG.nav.push(h) });
export const useParams = () => window.__PARAMS || {};
