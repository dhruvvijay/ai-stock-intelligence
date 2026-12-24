import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ['better-sqlite3','undici','web-push'],
  poweredByHeader:false,
  async headers(){
    return [{source:'/api/:path*',headers:[{key:'Cache-Control',value:'private, no-store'}]}];
  }
};
export default config;
