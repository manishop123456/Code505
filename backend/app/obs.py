"""Structured JSON logging with a per-request id."""
import contextvars, json, logging, sys, time, uuid
from . import config

request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")


class JsonFormatter(logging.Formatter):
    def format(self, r):
        d = {"ts": time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(r.created)), "level": r.levelname, "logger": r.name,
             "msg": r.getMessage(), "request_id": request_id.get()}
        d.update(getattr(r, "extra_fields", {}))
        if r.exc_info: d["exc"] = self.formatException(r.exc_info)
        return json.dumps(d, default=str)


def setup():
    h = logging.StreamHandler(sys.stderr); h.setFormatter(JsonFormatter())
    log = logging.getLogger("app"); log.handlers[:] = [h]; log.setLevel(config.S.log_level); log.propagate = False
    return log


log = setup()


def new_request_id(incoming: str | None) -> str:
    return incoming[:64] if incoming and incoming.replace("-", "").replace("_", "").isalnum() else uuid.uuid4().hex[:16]
