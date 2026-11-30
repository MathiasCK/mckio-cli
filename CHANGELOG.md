# @mckio/cli

## 0.1.0

### Minor Changes

- [`1a5da75`](https://github.com/MathiasCK/mckio-cli/commit/1a5da75a3109254b016bbf735b21194585bd7dde) Thanks [@MathiasCK](https://github.com/MathiasCK)! - Initial release: `mckio env:pull`, which downloads a Doppler config into a local env file. Written atomically beside the target so a failed download leaves the existing file untouched, with mode `0600` and `DOPPLER_*` metadata stripped. The config defaults to `prd` and can be overridden with a bare flag (`--dev`, `--stg`); on CI, `DOPPLER_TOKEN` replaces the interactive login.
