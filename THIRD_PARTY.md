# 第三方组件与素材来源

工栈将 Python、SQL 运行环境和代码编辑器放在 [dist/runtime](dist/runtime/) 中。下表所列组件各自沿用上游许可证。分发完整应用或单独部署 `dist/` 时，请一并保留 [NOTICES.txt](dist/runtime/NOTICES.txt)、[MPL-2.0.txt](dist/runtime/MPL-2.0.txt) 和 [PYTHON-LICENSE.txt](dist/runtime/PYTHON-LICENSE.txt)。

## 运行环境

| 组件 | 随附文件 | 上游代码与许可 |
| --- | --- | --- |
| Pyodide 0.27.7 | `pyodide.js`、`pyodide.asm.js`、`pyodide.asm.wasm`、`python_stdlib.zip`、`pyodide-lock.json` | [对应版本源码](https://github.com/pyodide/pyodide/tree/0.27.7) · [MPL 2.0](dist/runtime/MPL-2.0.txt) |
| CPython 3.12.7 | 随 Pyodide 提供的解释器与标准库 | [源码发行版](https://www.python.org/downloads/release/python-3127/) · [Python 许可](dist/runtime/PYTHON-LICENSE.txt) · [组件声明](https://docs.python.org/3.12/license.html) |
| sql.js 1.13.0 | `sql-wasm.js`、`sql-wasm.wasm` | [对应版本源码](https://github.com/sql-js/sql.js/tree/v1.13.0) · [作者](https://github.com/sql-js/sql.js/blob/v1.13.0/AUTHORS) · [MIT](dist/runtime/NOTICES.txt) |
| SQLite 3.49.1 | 随 sql.js 编译到 WebAssembly | [版本与源码标识](https://www.sqlite.org/releaselog/3_49_1.html) · [上游公有领域声明](https://sqlite.org/copyright.html) |

工栈使用 [pyodide@0.27.7](https://registry.npmjs.org/pyodide/-/pyodide-0.27.7.tgz) 的 `package/` 目录和 [sql.js@1.13.0](https://registry.npmjs.org/sql.js/-/sql.js-1.13.0.tgz) 的 `package/dist/` 目录中上表所列文件，未修改这些文件。Pyodide 的源码可从上表对应版本链接获取，适用 MPL 2.0。若修改 Pyodide 后再分发，请按 [MPL 第 3 节](https://www.mozilla.org/en-US/MPL/2.0/) 提供修改后的对应源码及获取方式。

[pyodide-lock.json](dist/runtime/pyodide-lock.json) 包含可用 Python 包的索引。索引中出现的包名不代表工栈随附了所有包的二进制文件。浏览器中的 Python 和 SQL 接入代码分别见 [studio.js](dist/studio.js) 和 [mes-worker.js](dist/runtime/mes-worker.js)。

## 代码编辑器

[编辑器入口](tooling/editor.mjs) 使用 CodeMirror 6 和 Lezer。[锁文件](tooling/package-lock.json) 记录 npm 包版本、下载地址与完整性校验值。以下包均采用 MIT 许可，版权声明和许可原文见 [NOTICES.txt](dist/runtime/NOTICES.txt)。包名链接指向固定版本的 npm 发布包。

| 包 | 版本 |
| --- | --- |
| [@codemirror/autocomplete](https://registry.npmjs.org/@codemirror/autocomplete/-/autocomplete-6.20.4.tgz) | 6.20.4 |
| [@codemirror/commands](https://registry.npmjs.org/@codemirror/commands/-/commands-6.11.2.tgz) | 6.11.2 |
| [@codemirror/lang-python](https://registry.npmjs.org/@codemirror/lang-python/-/lang-python-6.2.1.tgz) | 6.2.1 |
| [@codemirror/language](https://registry.npmjs.org/@codemirror/language/-/language-6.13.1.tgz) | 6.13.1 |
| [@codemirror/lint](https://registry.npmjs.org/@codemirror/lint/-/lint-6.9.8.tgz) | 6.9.8 |
| [@codemirror/search](https://registry.npmjs.org/@codemirror/search/-/search-6.7.3.tgz) | 6.7.3 |
| [@codemirror/state](https://registry.npmjs.org/@codemirror/state/-/state-6.7.6.tgz) | 6.7.6 |
| [@codemirror/streamparser](https://registry.npmjs.org/@codemirror/streamparser/-/streamparser-6.0.0.tgz) | 6.0.0 |
| [@codemirror/theme-one-dark](https://registry.npmjs.org/@codemirror/theme-one-dark/-/theme-one-dark-6.1.3.tgz) | 6.1.3 |
| [@codemirror/view](https://registry.npmjs.org/@codemirror/view/-/view-6.44.5.tgz) | 6.44.5 |
| [@lezer/common](https://registry.npmjs.org/@lezer/common/-/common-1.5.7.tgz) | 1.5.7 |
| [@lezer/highlight](https://registry.npmjs.org/@lezer/highlight/-/highlight-1.2.5.tgz) | 1.2.5 |
| [@lezer/lr](https://registry.npmjs.org/@lezer/lr/-/lr-1.4.14.tgz) | 1.4.14 |
| [@lezer/python](https://registry.npmjs.org/@lezer/python/-/python-1.1.22.tgz) | 1.1.22 |
| [@marijn/find-cluster-break](https://registry.npmjs.org/@marijn/find-cluster-break/-/find-cluster-break-1.0.4.tgz) | 1.0.4 |
| [codemirror](https://registry.npmjs.org/codemirror/-/codemirror-6.0.2.tgz) | 6.0.2 |
| [crelt](https://registry.npmjs.org/crelt/-/crelt-1.0.7.tgz) | 1.0.7 |
| [style-mod](https://registry.npmjs.org/style-mod/-/style-mod-4.1.5.tgz) | 4.1.5 |
| [w3c-keyname](https://registry.npmjs.org/w3c-keyname/-/w3c-keyname-2.2.8.tgz) | 2.2.8 |

### 重建编辑器

只运行网站时可直接使用预构建的 [editor.mjs](dist/runtime/editor.mjs)。修改编辑器时，在仓库根目录执行以下命令。构建工具 [esbuild 0.25.9](https://github.com/evanw/esbuild/tree/v0.25.9) 使用 MIT 许可，仅在本地构建时使用。

```sh
cd tooling
npm ci
npm exec -- esbuild editor.mjs --bundle --minify --format=esm --outfile=../dist/runtime/editor.mjs
```

## 素材与参考资料

[首页插图与四张方向图](dist/assets/) 由本项目生成的两张图转换或裁切为 WebP。界面使用系统字体。课程中链接的外部规范、手册和参考网页由相应发布者提供，继续遵循原站的使用条件。

## 文件校验

以下 SHA-256 值对应本版随附的文件，便于复核下载或构建结果。升级依赖时，请同步更新锁文件、版本、源码链接、许可声明和校验值。

```text
5cbf661e8b30b04d97091259556a8b7685f53ea1894f10aa1fcdc2854b40ce33  dist/runtime/editor.mjs
9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c  dist/runtime/pyodide-lock.json
6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51  dist/runtime/pyodide.asm.js
a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f  dist/runtime/pyodide.asm.wasm
b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98  dist/runtime/pyodide.js
16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16  dist/runtime/python_stdlib.zip
694ca5b36aa3e6e71f417819d7df390b65343665fcfa5c69015ca33d93d291b3  dist/runtime/sql-wasm.js
0734155c83e493983d1f2ff5b09a4fab6e35a32e9449c7e4e545756439f62d73  dist/runtime/sql-wasm.wasm
```
