.PHONY: test test-python test-contracts e2e-local provenance demo docker preflight readiness

test: test-python test-contracts

test-python:
	python -m pytest -q

test-contracts:
	npm run compile && npm run test:contracts

e2e-local:
	npm run e2e:local

provenance:
	python scripts/generate_provenance.py

demo:
	./scripts/demo_local.sh

docker:
	docker compose up --build

preflight:
	npm run preflight:coston2

readiness:
	./scripts/readiness.sh
