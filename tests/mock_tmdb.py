"""Stand-in for the two TMDB calls the page makes. All data is made up.

The response shape follows what the page expects, which is not checked against TMDB itself.
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

KEY = 'test-tmdb-key'

EPISODES = {
    'tt5000001': {'show_id': 111, 'season_number': 1, 'episode_number': 2, 'name': 'Title 1-2'},
    'tt5000002': {'show_id': 777, 'season_number': 2, 'episode_number': 4, 'name': 'Title 2-4'},
}
SHOWS = {111: {'name': 'Invented Show', 'external_ids': {'imdb_id': 'tt9000001'}},
         777: {'name': 'Show Without IMDb', 'external_ids': {'imdb_id': None}}}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        if parse_qs(url.query).get('api_key') != [KEY]:
            return self.send(401, {'status_message': 'Invalid API key'})
        kind, _, ref = url.path.strip('/').partition('/')
        if kind == 'find':
            found = EPISODES.get(ref)
            return self.send(200, {'tv_episode_results': [found] if found else []})
        if kind == 'tv' and ref.isdigit() and int(ref) in SHOWS:
            return self.send(200, SHOWS[int(ref)])
        return self.send(404, {})


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
print('PORT', server.server_address[1], flush=True)
server.serve_forever()
