# Optional Linux browser for the end-to-end tests. Not part of the application.
FROM node:24-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*
ENV E2E_BROWSER_PATH=/usr/bin/chromium
WORKDIR /repo
CMD ["node", "--disable-warning=ExperimentalWarning", "--test", "--test-concurrency=1", "--test-timeout=90000", "e2e/flow.test.mjs", "e2e/offline.test.mjs", "e2e/experience.test.mjs", "e2e/voice.test.mjs"]
