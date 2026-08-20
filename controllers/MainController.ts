import type { Request, Response } from "express";

export const HomePage = (req: Request, res: Response): void => {
  if (req.user) {
    res.redirect(`/${req.user.username}`);
    return;
  }

  res.send(`
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta
          name="description"
          content="EasyDrive gives your files a simple home among the stars."
        />
        <title>EasyDrive — Your space for every file</title>
        <style>
          :root {
            color-scheme: dark;
            --background: #03040a;
            --text: #f7f7fb;
            --muted: #a9adbd;
            --line: rgba(255, 255, 255, 0.12);
            --violet: #8b5cf6;
            --cyan: #57d9ff;
          }

          * {
            box-sizing: border-box;
          }

          html {
            min-width: 320px;
            background: var(--background);
          }

          body {
            min-height: 100vh;
            min-height: 100dvh;
            margin: 0;
            overflow-x: hidden;
            color: var(--text);
            font-family:
              Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
              "Segoe UI", sans-serif;
            background:
              radial-gradient(circle at 74% 37%, rgba(74, 50, 173, 0.24), transparent 27rem),
              radial-gradient(circle at 14% 82%, rgba(24, 118, 150, 0.13), transparent 25rem),
              var(--background);
          }

          body::before {
            position: fixed;
            inset: 0;
            z-index: -2;
            content: "";
            pointer-events: none;
            opacity: 0.72;
            background-image:
              radial-gradient(circle, rgba(255, 255, 255, 0.88) 0 1px, transparent 1.5px),
              radial-gradient(circle, rgba(115, 203, 255, 0.72) 0 1px, transparent 1.4px),
              radial-gradient(circle, rgba(255, 255, 255, 0.5) 0 0.8px, transparent 1.2px);
            background-position: 12px 18px, 64px 80px, 31px 49px;
            background-size: 102px 102px, 173px 173px, 67px 67px;
            mask-image: linear-gradient(to bottom, black, transparent 92%);
          }

          body::after {
            position: fixed;
            inset: 0;
            z-index: -1;
            content: "";
            pointer-events: none;
            background: linear-gradient(
              110deg,
              rgba(3, 4, 10, 0.2),
              rgba(3, 4, 10, 0.76) 48%,
              rgba(3, 4, 10, 0.1)
            );
          }

          a {
            color: inherit;
            text-decoration: none;
          }

          .page-shell {
            width: min(1180px, calc(100% - 48px));
            margin-inline: auto;
          }

          .site-header {
            position: relative;
            z-index: 20;
            display: flex;
            min-height: 88px;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          }

          .brand {
            display: inline-flex;
            align-items: center;
            gap: 11px;
            font-size: 1.05rem;
            font-weight: 760;
            letter-spacing: -0.03em;
          }

          .brand-mark {
            position: relative;
            width: 31px;
            height: 31px;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 50%;
            background:
              radial-gradient(circle at 35% 30%, #ffffff 0 4%, transparent 5%),
              radial-gradient(circle at 38% 33%, #93e9ff, #7357e8 48%, #171436 74%);
            box-shadow:
              0 0 22px rgba(109, 92, 246, 0.42),
              inset -5px -5px 10px rgba(3, 4, 10, 0.55);
          }

          .brand-mark::after {
            position: absolute;
            top: 13px;
            left: -6px;
            width: 41px;
            height: 7px;
            content: "";
            border: 1px solid rgba(155, 226, 255, 0.68);
            border-radius: 50%;
            transform: rotate(-18deg);
          }

          .nav-actions {
            display: flex;
            align-items: center;
            gap: 11px;
          }

          .nav-button {
            position: relative;
            isolation: isolate;
            display: inline-flex;
            min-height: 44px;
            align-items: center;
            justify-content: center;
            padding: 0 20px;
            overflow: visible;
            border: 1px solid var(--line);
            border-radius: 14px;
            font-size: 0.9rem;
            font-weight: 700;
            letter-spacing: -0.01em;
            transition:
              transform 180ms ease,
              border-color 180ms ease,
              box-shadow 180ms ease,
              background 180ms ease;
          }

          .nav-button::after {
            position: absolute;
            bottom: -19px;
            left: 50%;
            z-index: -1;
            width: 30px;
            height: 25px;
            content: "";
            pointer-events: none;
            opacity: 0;
            background: radial-gradient(
              ellipse at 50% 0%,
              #ffffff 0 8%,
              #7ce9ff 18%,
              #7c5cff 43%,
              rgba(213, 74, 255, 0.5) 58%,
              transparent 74%
            );
            filter: blur(1px);
            transform: translate(-50%, -10px) scaleY(0.25);
            transform-origin: top;
            transition:
              opacity 160ms ease,
              transform 180ms ease;
          }

          .nav-button:hover,
          .nav-button:focus-visible {
            transform: translateY(-5px) scale(1.035);
          }

          .nav-button:hover::after,
          .nav-button:focus-visible::after {
            opacity: 0.9;
            transform: translate(-50%, 0) scaleY(1);
            animation: flame 520ms ease-in-out infinite alternate;
          }

          .nav-button:focus-visible {
            outline: 2px solid var(--cyan);
            outline-offset: 4px;
          }

          .login-button {
            color: #e8e9f2;
            background: rgba(255, 255, 255, 0.035);
            backdrop-filter: blur(14px);
          }

          .login-button:hover,
          .login-button:focus-visible {
            border-color: rgba(132, 219, 255, 0.55);
            background: rgba(87, 217, 255, 0.08);
            box-shadow: 0 12px 30px rgba(57, 166, 211, 0.12);
          }

          .signup-button {
            border-color: rgba(180, 163, 255, 0.45);
            background: linear-gradient(135deg, #7656e9, #9971ff);
            box-shadow:
              0 8px 24px rgba(112, 79, 235, 0.3),
              inset 0 1px rgba(255, 255, 255, 0.26);
          }

          .signup-button:hover,
          .signup-button:focus-visible {
            box-shadow:
              0 18px 42px rgba(112, 79, 235, 0.48),
              0 0 32px rgba(87, 217, 255, 0.12),
              inset 0 1px rgba(255, 255, 255, 0.3);
          }

          .hero {
            display: grid;
            min-height: calc(100vh - 88px);
            min-height: calc(100dvh - 88px);
            grid-template-columns: minmax(0, 1.04fr) minmax(420px, 0.96fr);
            align-items: center;
            gap: clamp(28px, 5vw, 84px);
            padding-block: 52px 68px;
          }

          .hero-copy {
            position: relative;
            z-index: 5;
            max-width: 650px;
          }

          .eyebrow {
            display: inline-flex;
            align-items: center;
            gap: 9px;
            margin: 0 0 22px;
            padding: 8px 12px;
            border: 1px solid rgba(137, 209, 255, 0.16);
            border-radius: 999px;
            color: #c8d4e7;
            background: rgba(16, 21, 39, 0.62);
            font-size: 0.77rem;
            font-weight: 700;
            letter-spacing: 0.12em;
            text-transform: uppercase;
            backdrop-filter: blur(12px);
          }

          .eyebrow-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: var(--cyan);
            box-shadow: 0 0 14px var(--cyan);
            animation: pulse 2.2s ease-in-out infinite;
          }

          h1 {
            max-width: 740px;
            margin: 0;
            font-size: clamp(3.5rem, 7vw, 6.25rem);
            font-weight: 800;
            line-height: 0.86;
            letter-spacing: -0.075em;
          }

          .cosmic-word {
            display: inline-block;
            padding-inline: 0.03em 0.08em;
            color: transparent;
            background-image:
              radial-gradient(circle, #ffffff 0 1px, transparent 1.7px),
              radial-gradient(circle, #87e7ff 0 1.2px, transparent 1.9px),
              radial-gradient(circle, rgba(255, 255, 255, 0.72) 0 0.8px, transparent 1.4px),
              linear-gradient(110deg, #050817 4%, #38277f 30%, #0a6c92 58%, #29115d 82%, #050817 100%);
            background-position: 0 0, 19px 13px, 8px 26px, 50% 50%;
            background-size: 34px 37px, 53px 47px, 29px 31px, 100% 100%;
            background-clip: text;
            -webkit-background-clip: text;
            -webkit-text-stroke: 1px rgba(188, 231, 255, 0.24);
            filter:
              drop-shadow(0 0 9px rgba(87, 217, 255, 0.3))
              drop-shadow(0 0 25px rgba(116, 80, 231, 0.28));
            animation: cosmic-text 8s linear infinite;
          }

          .headline-tail {
            display: block;
            padding-right: 0.08em;
            padding-bottom: 0.12em;
            color: transparent;
            background: linear-gradient(112deg, #ffffff 8%, #a9eaff 47%, #9b7aff 82%);
            background-clip: text;
            -webkit-background-clip: text;
            filter: drop-shadow(0 0 28px rgba(102, 91, 229, 0.16));
          }

          .hero-description {
            max-width: 590px;
            margin: 28px 0 0;
            color: var(--muted);
            font-size: clamp(1rem, 1.4vw, 1.18rem);
            line-height: 1.72;
          }

          .hero-description strong {
            color: #eef2ff;
            font-weight: 650;
          }

          .feature-row {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 34px;
          }

          .feature-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 9px 12px;
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 10px;
            color: #c7cad5;
            background: rgba(255, 255, 255, 0.025);
            font-size: 0.8rem;
            font-weight: 620;
          }

          .feature-pill::before {
            width: 5px;
            height: 5px;
            content: "";
            border-radius: 50%;
            background: linear-gradient(135deg, var(--cyan), var(--violet));
            box-shadow: 0 0 8px rgba(87, 217, 255, 0.66);
          }

          .space-visual {
            position: relative;
            display: grid;
            width: min(100%, 510px);
            aspect-ratio: 1;
            place-items: center;
            justify-self: end;
            filter: drop-shadow(0 34px 55px rgba(0, 0, 0, 0.45));
          }

          .space-visual::before {
            position: absolute;
            width: 78%;
            height: 78%;
            content: "";
            border-radius: 50%;
            background: radial-gradient(circle, rgba(111, 84, 230, 0.22), transparent 68%);
            filter: blur(16px);
            animation: breathe 4.4s ease-in-out infinite;
          }

          .orbit {
            position: absolute;
            width: 86%;
            height: 42%;
            border: 1px solid rgba(161, 199, 255, 0.22);
            border-radius: 50%;
            transform: rotate(-24deg);
            box-shadow:
              0 -1px rgba(121, 95, 243, 0.2),
              inset 0 1px rgba(90, 215, 255, 0.08);
          }

          .orbit::after {
            position: absolute;
            top: 50%;
            right: -6px;
            width: 11px;
            height: 11px;
            content: "";
            border: 2px solid #c4f3ff;
            border-radius: 50%;
            background: var(--cyan);
            box-shadow:
              0 0 18px var(--cyan),
              0 0 38px rgba(87, 217, 255, 0.42);
          }

          .orbit-secondary {
            width: 70%;
            height: 70%;
            border-color: rgba(154, 120, 255, 0.13);
            transform: rotate(52deg);
          }

          .orbit-secondary::after {
            top: 9%;
            right: 12%;
            width: 7px;
            height: 7px;
            border: 0;
            background: #b899ff;
            box-shadow: 0 0 14px #9c7aff;
          }

          .planet {
            position: relative;
            width: 55%;
            aspect-ratio: 1;
            overflow: hidden;
            border: 1px solid rgba(205, 218, 255, 0.26);
            border-radius: 50%;
            background:
              radial-gradient(circle at 33% 28%, rgba(255, 255, 255, 0.8) 0 1%, transparent 2%),
              radial-gradient(ellipse at 67% 74%, rgba(29, 15, 70, 0.92) 0 15%, transparent 16%),
              radial-gradient(ellipse at 33% 69%, rgba(33, 176, 218, 0.24) 0 10%, transparent 23%),
              radial-gradient(circle at 36% 30%, #94e8ff 0, #6551da 28%, #2a1e64 58%, #080b1d 82%);
            box-shadow:
              -20px -16px 52px rgba(95, 209, 255, 0.18),
              25px 27px 54px rgba(7, 4, 25, 0.85),
              inset 16px 11px 28px rgba(202, 246, 255, 0.12),
              inset -30px -26px 48px rgba(2, 4, 17, 0.76);
            animation: float 5s ease-in-out infinite;
          }

          .planet::before,
          .planet::after {
            position: absolute;
            left: -12%;
            width: 128%;
            height: 24%;
            content: "";
            border-radius: 50%;
            background: rgba(128, 216, 255, 0.07);
            filter: blur(3px);
            transform: rotate(-12deg);
          }

          .planet::before {
            top: 28%;
          }

          .planet::after {
            top: 55%;
            background: rgba(165, 124, 255, 0.08);
          }

          .file-card {
            position: absolute;
            z-index: 4;
            display: flex;
            width: 148px;
            align-items: center;
            gap: 10px;
            padding: 12px;
            border: 1px solid rgba(255, 255, 255, 0.16);
            border-radius: 14px;
            color: #f4f6ff;
            background: rgba(15, 18, 37, 0.7);
            box-shadow: 0 18px 42px rgba(0, 0, 0, 0.3);
            font-size: 0.72rem;
            font-weight: 700;
            backdrop-filter: blur(16px);
          }

          .file-card small {
            display: block;
            margin-top: 2px;
            color: #8f94a8;
            font-size: 0.62rem;
            font-weight: 550;
          }

          .file-icon {
            position: relative;
            width: 30px;
            height: 34px;
            flex: 0 0 auto;
            border: 1px solid rgba(162, 230, 255, 0.42);
            border-radius: 7px;
            background: linear-gradient(145deg, rgba(86, 214, 255, 0.28), rgba(108, 77, 222, 0.32));
          }

          .file-icon::after {
            position: absolute;
            top: 8px;
            left: 7px;
            width: 14px;
            height: 2px;
            content: "";
            border-radius: 2px;
            background: rgba(255, 255, 255, 0.72);
            box-shadow:
              0 6px rgba(255, 255, 255, 0.38),
              0 12px rgba(255, 255, 255, 0.22);
          }

          .card-one {
            top: 17%;
            right: 0;
            animation: float-card 4s ease-in-out infinite;
          }

          .card-two {
            bottom: 15%;
            left: 0;
            animation: float-card 4.8s 700ms ease-in-out infinite;
          }

          .spark {
            position: absolute;
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background: white;
            box-shadow: 0 0 12px #bfefff;
            animation: twinkle 2s ease-in-out infinite;
          }

          .spark-one {
            top: 17%;
            left: 20%;
          }

          .spark-two {
            top: 32%;
            right: 15%;
            animation-delay: 600ms;
          }

          .spark-three {
            right: 23%;
            bottom: 17%;
            animation-delay: 1.1s;
          }

          @keyframes flame {
            from {
              transform: translate(-50%, 0) scaleX(0.82) scaleY(0.86);
            }
            to {
              transform: translate(-50%, 2px) scaleX(1.12) scaleY(1.08);
            }
          }

          @keyframes pulse {
            50% {
              opacity: 0.5;
              box-shadow: 0 0 6px var(--cyan);
            }
          }

          @keyframes breathe {
            50% {
              opacity: 0.72;
              transform: scale(1.08);
            }
          }

          @keyframes float {
            50% {
              transform: translateY(-9px) rotate(1.2deg);
            }
          }

          @keyframes float-card {
            50% {
              transform: translateY(-10px);
            }
          }

          @keyframes twinkle {
            50% {
              opacity: 0.2;
              transform: scale(0.55);
            }
          }

          @keyframes cosmic-text {
            0% {
              background-position: 0 0, 19px 13px, 8px 26px, 50% 50%;
            }
            50% {
              background-position: 17px -18.5px, -7.5px 36.5px, 22.5px 10.5px, 50% 50%;
            }
            100% {
              background-position: 34px -37px, -34px 60px, 37px -5px, 50% 50%;
            }
          }

          @media (min-width: 901px) and (max-height: 800px) {
            .hero {
              padding-block: 32px 44px;
            }

            .eyebrow {
              margin-bottom: 16px;
            }

            .hero-description {
              margin-top: 20px;
            }

            .feature-row {
              margin-top: 24px;
            }

            .space-visual {
              width: min(100%, 440px);
            }
          }

          @media (max-width: 900px) {
            .hero {
              grid-template-columns: 1fr;
              gap: 24px;
              padding-top: 72px;
              text-align: center;
            }

            .hero-copy {
              max-width: 720px;
              margin-inline: auto;
            }

            .hero-description {
              margin-inline: auto;
            }

            .feature-row {
              justify-content: center;
            }

            .space-visual {
              width: min(100%, 470px);
              justify-self: center;
            }
          }

          @media (max-width: 560px) {
            .page-shell {
              width: min(100% - 28px, 1180px);
            }

            .site-header {
              min-height: 76px;
            }

            .brand {
              gap: 8px;
              font-size: 0.94rem;
            }

            .brand-mark {
              width: 27px;
              height: 27px;
            }

            .brand-mark::after {
              top: 11px;
              left: -5px;
              width: 35px;
            }

            .nav-actions {
              gap: 7px;
            }

            .nav-button {
              min-height: 39px;
              padding-inline: 12px;
              border-radius: 11px;
              font-size: 0.78rem;
            }

            .hero {
              min-height: calc(100dvh - 76px);
              padding-block: 58px 72px;
            }

            .eyebrow {
              font-size: 0.68rem;
            }

            h1 {
              font-size: clamp(3rem, 16vw, 4.4rem);
            }

            .hero-description {
              margin-top: 20px;
              font-size: 0.98rem;
            }

            .feature-row {
              margin-top: 26px;
            }

            .space-visual {
              width: min(112%, 390px);
              margin-inline: -6%;
            }

            .file-card {
              width: 130px;
              padding: 9px;
            }

            .file-icon {
              width: 26px;
              height: 30px;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            *,
            *::before,
            *::after {
              scroll-behavior: auto !important;
              animation-duration: 0.01ms !important;
              animation-iteration-count: 1 !important;
              transition-duration: 0.01ms !important;
            }
          }
        </style>
      </head>
      <body>
        <header class="site-header page-shell">
          <div class="brand" aria-label="EasyDrive">
            <span class="brand-mark" aria-hidden="true"></span>
            <span>EasyDrive</span>
          </div>

          <nav class="nav-actions" aria-label="Account navigation">
            <a class="nav-button login-button" href="/log-in">Log in</a>
            <a class="nav-button signup-button" href="/sign-up">Sign up</a>
          </nav>
        </header>

        <main class="hero page-shell">
          <section class="hero-copy" aria-labelledby="hero-title">
            <p class="eyebrow">
              <span class="eyebrow-dot" aria-hidden="true"></span>
              Your personal file universe
            </p>

            <h1 id="hero-title">
              Make <span class="cosmic-word">Space</span>
              <span class="headline-tail">With EasyDrive.</span>
            </h1>

            <p class="hero-description">
              A calm, simple home for everything that matters. Keep your files
              close, your workspace clear, and your digital world
              <strong>effortlessly organized.</strong>
            </p>

            <div class="feature-row" aria-label="Highlights">
              <span class="feature-pill">Simple by design</span>
              <span class="feature-pill">Your files, your space</span>
              <span class="feature-pill">Ready when you are</span>
            </div>
          </section>

          <div class="space-visual" role="img" aria-label="Files orbiting a glowing planet in deep space">
            <span class="spark spark-one" aria-hidden="true"></span>
            <span class="spark spark-two" aria-hidden="true"></span>
            <span class="spark spark-three" aria-hidden="true"></span>
            <div class="orbit" aria-hidden="true"></div>
            <div class="orbit orbit-secondary" aria-hidden="true"></div>
            <div class="planet" aria-hidden="true"></div>

            <div class="file-card card-one" aria-hidden="true">
              <span class="file-icon"></span>
              <span>Projects<small>12 files</small></span>
            </div>

            <div class="file-card card-two" aria-hidden="true">
              <span class="file-icon"></span>
              <span>Memories<small>Synced now</small></span>
            </div>
          </div>
        </main>
      </body>
    </html>
  `);
};
