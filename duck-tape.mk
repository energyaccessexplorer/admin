DIST = ./dist

DT_BASE ?= "/"

lint:
	eslint --format unix --fix ./src

check-supabase:
	@ test -n "${SUPABASE_URL}" && test -n "${SUPABASE_ANON_KEY}" || { echo "SUPABASE_URL and SUPABASE_ANON_KEY must be set in the environment or CI variables" >&2; exit 1; }

build: check-supabase deps
	@mkdir -p src images templates views

	@rsync -r src ${DIST}/
	@rsync -r images ${DIST}/
	@rsync -r templates ${DIST}/
	@rsync -r views/ ${DIST}

	@mkdir -p ${DIST}/lib
	@mkdir -p ${DIST}/lib/fonts
	@cp ./src/duck-tape.js ${DIST}/lib/dt.js
	@cp ./src/style.css ${DIST}/lib/dt-style.css
	@cp ./src/lib/fonts/bootstrap-icons.* ${DIST}/lib/fonts/

	@echo '{}' \
		| jq --arg supabase_url "${SUPABASE_URL}" --arg supabase_anon_key "${SUPABASE_ANON_KEY}" \
		'.api = ${DT_API} | .supabase_url = $$supabase_url | .supabase_anon_key = $$supabase_anon_key' \
		| jq '.logo = ${DT_LOGO}' \
		| jq '.production = ${DT_PRODUCTION}' \
		| jq '.upload = ${DT_UPLOAD}' \
		| jq '.src = ${DT_SRC}' \
		| jq '.base = ${DT_BASE}' \
		| jq '.project = ${DT_PROJECT}' \
		| jq '.paver_endpoint = ${PAVER_ENDPOINT}' \
		| jq '.departer_endpoint = ${DEPARTER_ENDPOINT}' \
		| jq '.status = ${STATUS_ENDPOINT}' \
		| jq '.upload_bucket = ${UPLOAD_BUCKET}' \
		| jq '.upload_prefix = ${UPLOAD_PREFIX}' \
		| jq '.email_reset = ${EMAIL_RESET}' \
		> tmpconfig

	@cat tmpconfig | jq

	@touch src/config-extras.js

	@printf "%s" "export const config = " | \
		cat - tmpconfig \
		src/config-extras.js \
		> ${DIST}/config.js

	@rm -f tmpconfig

sync:
	@rsync -OPvr \
		--copy-links \
		--checksum \
		--delete-after \
		${DIST}/ \
		${DT_HOST}:${DT_DEST}

synced:
	@rsync -OPr \
		--info=FLIST0 \
		--dry-run \
		--copy-links \
		--checksum \
		--delete-after \
		${DIST}/ \
		${DT_HOST}:${DT_DEST}

deploy: envpatchreverse build sync envpatch
	bmake build env=development
