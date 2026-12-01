# Reproducing the ML CI environment

On Linux x86_64 with Python 3.11, use a fresh virtual environment:

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install 'torch==2.6.0+cpu' --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r ml/requirements-ci.lock.txt
python -m pip check
python -m pytest ml -q
```

Versions are derived from successful workflow run 46727754209. The lock is version-pinned, not hash-locked; other platforms and GPU builds are not certified. requirements.txt remains the portable dependency specification. Regenerate the CI lock only after testing the updated environment.
