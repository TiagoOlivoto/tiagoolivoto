# Atualiza fallback-data.json com Google Scholar (via SerpApi), ORCID, Crossref e GitHub.
#
#   Rscript scripts/update_data.R      (na raiz do repositório)
#
# Chaves: variáveis de ambiente SERPAPI_KEY e GITHUB_TOKEN (opcional) ou, no
# computador local, o arquivo keys.json (que nunca vai para o GitHub).
#
# Regra principal: uma fonte fora do ar nunca apaga dados. Sem o Scholar o script
# para com erro e o arquivo fica como está; nas demais fontes valem os dados antigos.

library(httr2)
library(jsonlite)

SCHOLAR_ID   <- "QjxIJkcAAAAJ"
ORCID_ID     <- "0000-0002-0241-9636"
GITHUB_USERS <- c("nepem-ufsc", "TiagoOlivoto")
DATA_FILE    <- "fallback-data.json"

# ---- utilidades --------------------------------------------------------------
keys <- if (file.exists("keys.json")) read_json("keys.json") else list()
setting <- function(env, key) {
  v <- Sys.getenv(env)
  if (nzchar(v)) v else keys[[key]] %||% ""
}
SERPAPI_KEY  <- setting("SERPAPI_KEY", "serpapi_api_key")
GITHUB_TOKEN <- Sys.getenv("GITHUB_TOKEN")

get_json <- function(url, ..., token = "") {
  req <- request(url) |>
    req_url_query(...) |>
    req_headers(Accept = "application/json") |>
    req_timeout(60) |>
    req_retry(max_tries = 3)
  if (nzchar(token)) req <- req_auth_bearer_token(req, token)
  req |> req_perform() |> resp_body_json()
}

# Executa uma fonte opcional; se falhar, avisa e devolve NULL
optional <- function(name, expr) {
  tryCatch(expr, error = function(e) {
    message("AVISO: ", name, " falhou (", conditionMessage(e), "). Mantendo os dados antigos.")
    NULL
  })
}

# Chave para comparar títulos: só letras minúsculas sem acento e números
title_key <- function(x) {
  x <- gsub("<[^>]*>|&[a-z]+;", "", x %||% "")
  gsub("[^a-z0-9]", "", tolower(x), perl = TRUE)
}
is_doi <- function(x) is.character(x) && length(x) == 1 && grepl("^10\\.\\d{4,}/", x)
clean_doi <- function(x) sub("^(https?://(dx\\.)?doi\\.org/|doi:\\s*)", "", trimws(x %||% ""), ignore.case = TRUE)

# ---- fontes ------------------------------------------------------------------
fetch_scholar <- function() {
  if (!nzchar(SERPAPI_KEY)) stop("SERPAPI_KEY não definida.")
  articles <- list()
  cited_by <- NULL
  repeat {
    page <- tryCatch(
      get_json("https://serpapi.com/search.json", engine = "google_scholar_author",
               author_id = SCHOLAR_ID, hl = "pt-br", num = 100, start = length(articles),
               api_key = SERPAPI_KEY),
      # a mensagem original poderia conter a URL com a chave
      error = function(e) stop("SerpApi não respondeu (", class(e)[1], ").", call. = FALSE)
    )
    if (is.null(cited_by)) cited_by <- page$cited_by
    articles <- c(articles, page$articles)
    if (length(page$articles) < 100) break
  }
  list(cited_by = cited_by, articles = articles)
}

# As duas funções abaixo devolvem list(<chave do título> = list(doi, journal))
fetch_orcid <- function() {
  out <- list()
  for (g in get_json(sprintf("https://pub.orcid.org/v3.0/%s/works", ORCID_ID))$group) {
    ids <- g[["external-ids"]][["external-id"]]
    dois <- vapply(Filter(\(i) i[["external-id-type"]] == "doi", ids),
                   \(i) clean_doi(i[["external-id-value"]]), "")
    doi <- Find(is_doi, dois)
    for (w in g[["work-summary"]]) {
      key <- title_key(w$title$title$value)
      if (nzchar(key) && is.null(out[[key]]$doi))
        out[[key]] <- list(doi = doi, journal = w[["journal-title"]]$value)
    }
  }
  out
}

fetch_crossref <- function() {
  url <- "https://api.crossref.org/works"
  items <- c(
    get_json(url, filter = paste0("orcid:", ORCID_ID), rows = 300)$message$items,
    get_json(url, query.author = "Tiago Olivoto", rows = 300)$message$items
  )
  out <- list()
  for (it in items) {
    mine <- any(vapply(it$author, \(a) grepl("olivoto", a$family %||% "", ignore.case = TRUE), NA))
    if (!mine || !length(it$title) || identical(it$type, "posted-content")) next
    key <- title_key(it$title[[1]])
    if (nzchar(key) && is.null(out[[key]]) && is_doi(it$DOI))
      out[[key]] <- list(doi = it$DOI, journal = unlist(it[["container-title"]])[1])
  }
  out
}

fetch_github <- function(user) {
  repos <- get_json(sprintf("https://api.github.com/users/%s/repos", user),
                    sort = "pushed", per_page = 100, token = GITHUB_TOKEN)
  # sem forks, cópias arquivadas (pliman e metan vivem na NEPEM-UFSC) e ".github"
  repos <- Filter(\(r) !isTRUE(r$fork) && !isTRUE(r$archived) && !startsWith(r$name, "."), repos)
  lapply(repos, function(r) {
    home <- r$homepage %||% ""
    if (!nzchar(home) && isTRUE(r$has_pages))
      home <- sprintf("https://%s.github.io/%s/", tolower(user), r$name)
    list(name = r$name, html_url = r$html_url, homepage = home,
         description = r$description %||% "", language = r$language %||% "",
         stargazers_count = r$stargazers_count, forks_count = r$forks_count,
         updated_at = r$updated_at, topics = r$topics)
  })
}

# ---- coleta ------------------------------------------------------------------
old <- if (file.exists(DATA_FILE)) read_json(DATA_FILE) else list()
old_articles <- old$scholarData$articles

scholar <- fetch_scholar()
if (length(scholar$cited_by$table) < 3) stop("Scholar sem métricas: nada foi alterado.")
if (length(scholar$articles) < 0.9 * length(old_articles))
  stop(sprintf("Scholar devolveu só %d artigos (antes: %d): nada foi alterado.",
               length(scholar$articles), length(old_articles)))

orcid    <- optional("ORCID", fetch_orcid())
crossref <- optional("Crossref", fetch_crossref())
previous <- list()
for (a in old_articles) if (is_doi(a$doi)) previous[[title_key(a$title)]] <- list(doi = a$doi)

repos <- list()
for (user in GITHUB_USERS) {
  found <- optional(paste("GitHub", user), fetch_github(user))
  if (is.null(found))
    found <- Filter(\(r) startsWith(tolower(r$html_url), tolower(sprintf("https://github.com/%s/", user))),
                    old$githubRepos)
  repos <- c(repos, found)
}

# ---- montagem ----------------------------------------------------------------
articles <- lapply(scholar$articles, function(a) {
  key <- title_key(a$title)
  hits <- if (nzchar(key)) list(orcid[[key]], crossref[[key]], previous[[key]]) else list()
  doi <- Find(is_doi, lapply(hits, `[[`, "doi"))
  journal <- Find(\(j) is.character(j) && !is.na(j) && nzchar(j), lapply(hits, `[[`, "journal"))
  # "Methods in Ecology and Evolution 11 (6), 783-789, 2020" -> só o nome
  if (is.null(journal)) journal <- sub(",?\\s+\\d.*$", "", a$publication %||% "")

  out <- list(title = a$title, link = a$link, authors = a$authors %||% "",
              year = as.character(a$year %||% ""), journalTitle = journal,
              cited_by = list(value = a$cited_by$value %||% 0L))
  if (!is.null(doi)) out <- c(out, doi = doi, doiLink = paste0("https://doi.org/", doi))
  out
})
cites <- vapply(articles, \(a) as.numeric(a$cited_by$value), 0)
years <- suppressWarnings(as.numeric(vapply(articles, `[[`, "", "year")))
articles <- articles[order(-cites, -ifelse(is.na(years), 0, years))]

# O site espera as chaves citations / h_index / i10_index, nesta ordem
metrics <- Map(\(row, name) setNames(list(row[[1]]), name),
               scholar$cited_by$table[1:3], c("citations", "h_index", "i10_index"))

new <- list(
  githubRepos = repos,
  scholarData = list(
    profile = list(cited_by = list(table = unname(metrics), graph = scholar$cited_by$graph)),
    articles = articles
  )
)

tmp <- paste0(DATA_FILE, ".tmp")
write_json(new, tmp, auto_unbox = TRUE, pretty = TRUE)
invisible(read_json(tmp)) # confere se o JSON é válido antes de substituir
invisible(file.rename(tmp, DATA_FILE))

with_doi <- \(x) sum(vapply(x, \(a) is_doi(a$doi), NA))
message(sprintf("Citações: %s | Artigos: %d (antes %d) | Com DOI: %d (antes %d) | Repositórios: %d (antes %d)",
                metrics[[1]]$citations$all, length(articles), length(old_articles),
                with_doi(articles), with_doi(old_articles), length(repos), length(old$githubRepos)))
