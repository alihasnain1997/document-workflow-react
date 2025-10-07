# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is currently not compatible with SWC. See [this issue](https://github.com/vitejs/vite-plugin-react/issues/428) for tracking the progress.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    # Document Workflow (React + TypeScript + Vite)

    A small demo application for viewing PDF documents using React, TypeScript and Vite.

    This repository contains a lightweight PDF viewer component and utilities that integrate PDF.js into a Vite + React app. It's intended as a starting point for building document workflows (previewing, navigating, and inspecting PDFs) in a modern front-end stack.

    ## What this project does

    - Renders PDF files in the browser using PDF.js (types declared under `src/types/pdfjs-worker.d.ts`).
    - Provides a reusable `PDFViewer` React component at `src/components/PDFViewer.tsx`.
    - Includes helper utilities in `src/utils/pdfUtils.ts` to load and work with PDF documents.
    - Uses Vite for fast development, HMR, and production builds.

    ## Tech stack (in order of importance)

    1. Node.js (runtime for tooling)
    2. npm (or yarn/pnpm) - package manager
    3. Vite - dev server and build tool
    4. React - UI library
    5. TypeScript - static types
    6. pdfjs-dist / PDF.js - PDF rendering engine (worker types in `src/types`)
    7. ESLint (project includes an `eslint.config.js` for linting)

    Optional dev-time tools (may appear in package.json): `@vitejs/plugin-react`, `eslint`, `prettier`.

    ## Repository structure (key files)

    - `index.html` - Vite entry
    - `src/main.tsx` - React bootstrapping
    - `src/App.tsx` - App shell
    - `src/components/PDFViewer.tsx` - main PDF viewer component
    - `src/utils/pdfUtils.ts` - helper functions for working with PDF.js
    - `src/types/pdfjs-worker.d.ts` - TypeScript declaration for the PDF worker
    - `vite.config.ts`, `tsconfig.json`, `package.json` - project configs

    ## Prerequisites

    - Node.js 16+ (or current LTS)
    - npm, yarn, or pnpm

    ## How to run (development)

    1. Install dependencies

    ```bash
    npm install
    # or: yarn
    # or: pnpm install
    ```

    2. Start the dev server (Vite)

    ```bash
    npm run dev
    # or: yarn dev
    # Document Workflow (React + TypeScript + Vite)

    A small demo application for viewing and annotating PDF documents using React, TypeScript and Vite.

    This repository contains a lightweight PDF viewer component and utilities that integrate PDF.js into a Vite + React app. It's intended as a starting point for building document workflows (previewing, placing form fields, persisting metadata, and simple annotations) in a modern front-end stack.

    ## What this project does

    - Renders PDF files in the browser using PDF.js (types declared under `src/types/pdfjs-worker.d.ts`).
    - Provides a reusable `PDFViewer` React component at `src/components/PDFViewer.tsx`.
    - Lets users draw and place form fields on top of the PDF.
    - Supports dragging and dropping fields, and resizing (increase/decrease) fields.
    - Shows alignment guidelines while dragging fields to help snap/align.
    - Persists fields' metadata to a separate file (JSON) so annotations can be saved and reloaded.
    - Loads and renders saved fields on document load.
    - Includes helper utilities in `src/utils/pdfUtils.ts` to load and work with PDF documents.

    ## Tech stack (in order of importance)

    1. Node.js (runtime for tooling)
    2. npm / yarn / pnpm (package manager)
    3. Vite (dev server and bundler)
    4. React (UI library)
    5. TypeScript (static typing)
    6. pdfjs-dist / PDF.js (PDF rendering and worker)
    7. ESLint (linting)

    Dev/optional tools you may see in `package.json`: `@vitejs/plugin-react`, `prettier`, testing libs.

    ## Repository structure (key files)

    - `index.html` - Vite entry
    - `src/main.tsx` - React bootstrapping
    - `src/App.tsx` - App shell
    - `src/components/PDFViewer.tsx` - main PDF viewer + field editor
    - `src/utils/pdfUtils.ts` - helper functions for working with PDF.js
    - `src/types/pdfjs-worker.d.ts` - TypeScript declaration for the PDF worker
    - `vite.config.ts`, `tsconfig.json`, `package.json` - project configs

    ## Prerequisites

    - Node.js 16+ (recommended LTS)
    - npm, yarn, or pnpm

    ## How to run (development)

    1. Install dependencies

    ```bash
    npm install
    # or: yarn
    # or: pnpm install
    ```

    2. Start the dev server (Vite)

    ```bash
    npm run dev
    # or: yarn dev
    # or: pnpm dev
    ```

    Open http://localhost:5173 (or the URL printed by Vite) in your browser.

    ## Build for production

    ```bash
    npm run build
    npm run preview
    ```

    ## Data / metadata

    - Field metadata (positions, sizes, types, ids) are saved to a separate JSON file by the application. The exact location/name depends on implementation (check the save/load code paths in `src/components/PDFViewer.tsx` / `src/utils/pdfUtils.ts`).
    - On load, the app looks for the metadata file and renders the fields on top of the PDF so a previously created form/annotation layout is restored.

    ## Tests and linting

    If the project includes test or lint scripts in `package.json`, run:

    ```bash
    npm run lint
    npm run test
    ```

    ## Next steps / contributions

    - Add zoom controls, thumbnail navigation, and keyboard accessibility.
    - Add text-layer extraction for searchable annotations.
    - Add unit and integration tests and a CI workflow.

    ## License

    Add an appropriate `LICENSE` file if you plan to publish or share this project.

    ---

    If you'd like, I can also:

    - verify and fix `package.json` scripts to match the README,
    - add a minimal example PDF and sample metadata JSON so reviewers can try the viewer immediately,
    - or create a `CONTRIBUTING.md` with developer setup steps.
