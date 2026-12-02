from django.http import HttpResponse
from django.utils.cache import add_never_cache_headers


LIMITE_ARQUIVO = 4 * 1024 * 1024
LIMITE_REQUISICAO = LIMITE_ARQUIVO + 64 * 1024


class SegurancaDoPortal:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.get_host()
        comprimento = request.META.get("CONTENT_LENGTH") or "0"
        if request.method == "POST" and (
            len(comprimento) > 10 or not comprimento.isascii() or not comprimento.isdecimal()
            or int(comprimento) > LIMITE_REQUISICAO
        ):
            response = HttpResponse("O envio excede o limite de 4 MiB por planilha.", status=413)
        else:
            response = self.get_response(request)
        add_never_cache_headers(response)
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
            "font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; "
            "form-action 'self'; object-src 'none'"
        )
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
        return response
