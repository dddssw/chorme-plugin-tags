import { defineConfig } from 'vite'
import path from 'path'
import vue from '@vitejs/plugin-vue'
const renameHtmlPlugin = (newName) => ({
  name: "rename-html",
  enforce: "post",
  generateBundle(_, bundle) {
    for (const name in bundle) {
      if (name.endsWith(".html")) {
        bundle[name].fileName = path.join("", newName); // 移动到 html 文件夹并重命名
      }
    }
  },
});
// https://vite.dev/config/
export default defineConfig({
  build: {
    outDir: 'tagManage',
    emptyOutDir: false // 关闭自动清空
  },
  plugins: [vue(), renameHtmlPlugin("sidepanel.html")],
});
