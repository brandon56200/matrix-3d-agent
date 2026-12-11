# Matrix 3D Agent

A research article and interactive asset library built with Next.js. The article is at `/matrix`; the simulator is at `/`. The Three.js renderer and interactive mechanisms run in the browser. Models, texture maps, and films ship with the project.

## Local use

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. For the production version run `npm run build` followed by `npm start`. Open the localhost address printed in the terminal. A link such as `/?asset=bench-vise` opens a particular asset.

## Vercel

Import this folder as the project root with the **Next.js** preset and the default output directory. Use the lockfile and include the full `public` directory in the upload. The build command is `npm run build`. The inspector requires no API keys. The forklift model is about 70 MiB and downloads when selected. Browser hardware acceleration and WebGL 2 are required for the 3D view.
