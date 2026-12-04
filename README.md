# Manish Singh Parihar's Portfolio

**[Explore the live portfolio at manishsingh.tech](https://manishsingh.tech)**

Explore my full-stack and AI engineering work through an interactive desktop called the Spirit Garden. Open Grove from the dock to see what I built and open the live apps or source code.

![Portfolio Demo](assets/demo.gif)

[Watch full HD demo video (MP4)](assets/demo.mp4)

## Highlights

- **Projects.** Browse project cards and open their live demos or source repositories.
- **Desktop.** Use the dock to open apps, drag and resize windows, and switch between themed worlds.
- **Terminal.** Open the terminal and type `help` to see the available commands.
- **About and contact.** Read about my experience and find ways to get in touch.

## Tech stack

- Next.js 16 with the App Router, React 19, and Tailwind CSS
- Framer Motion and GSAP for animation, with Three.js and React Three Fiber for 3D scenes
- Zustand for desktop state and React Rnd for draggable and resizable windows

## Run locally

Install Node.js 20.9 or later and Bun.

```bash
git clone https://github.com/Msparihar/portfolio.git
cd portfolio
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). Edit [portfolio.json](src/config/portfolio.json) to change the portfolio content.

The repository includes fallback GitHub activity data. To sync repositories, set `GITHUB_TOKEN` and `GITHUB_USERNAME` before you run `bun run sync-projects:dry`. The contact form uses SMTP credentials when configured.

## License

The source code uses the [MIT License](LICENSE). See the existing notices for [Frostpane](licenses/frostpane.txt), [Kenney assets](public/models/ghibli/kenney/License.txt), and [VRM assets](public/models/vrm/LICENSE.txt).
