import os
import json
import time
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
CACHE_FILE = 'release_notes.json'
CACHE_DURATION = 14400  # 4 hours in seconds
FEED_URL = 'https://cloud.google.com/feeds/bigquery-release-notes.xml'

def parse_xml_feed(xml_content):
    """Parse the Atom feed XML and extract release notes entries."""
    try:
        root = ET.fromstring(xml_content)
        
        # XML namespaces (Atom namespace)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title_elem = entry.find('atom:title', ns)
            title_text = title_elem.text if title_elem is not None else 'Unknown Date'
            
            id_elem = entry.find('atom:id', ns)
            id_text = id_elem.text if id_elem is not None else ''
            
            updated_elem = entry.find('atom:updated', ns)
            updated_text = updated_elem.text if updated_elem is not None else ''
            
            # Extract alternate link or general link
            link_elem = entry.find("atom:link[@rel='alternate']", ns)
            if link_elem is None:
                link_elem = entry.find("atom:link", ns)
            link_href = link_elem.attrib.get('href', '') if link_elem is not None else ''
            
            content_elem = entry.find('atom:content', ns)
            content_html = content_elem.text if content_elem is not None else ''
            
            entries.append({
                'title': title_text,
                'id': id_text,
                'updated': updated_text,
                'link': link_href,
                'content': content_html
            })
        
        return entries
    except Exception as e:
        print(f"Error parsing XML: {e}")
        raise e

def get_release_notes(force_refresh=False):
    """Retrieve release notes, using cache if fresh and not forced to refresh."""
    now = time.time()
    
    # Check if cache exists and is fresh
    if not force_refresh and os.path.exists(CACHE_FILE):
        mtime = os.path.getmtime(CACHE_FILE)
        if now - mtime < CACHE_DURATION:
            try:
                with open(CACHE_FILE, 'r') as f:
                    data = json.load(f)
                    data['cached'] = True
                    data['cache_age'] = int(now - mtime)
                    data['last_refreshed'] = time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime(mtime))
                    return data
            except Exception as e:
                print(f"Error reading cache: {e}")
                # If cache reading fails, fallback to fetching
    
    # Fetch from feed
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        entries = parse_xml_feed(response.content)
        
        data = {
            'entries': entries,
            'status': 'success',
            'last_refreshed': time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime(now))
        }
        
        # Write to cache
        with open(CACHE_FILE, 'w') as f:
            json.dump(data, f, indent=2)
        
        data['cached'] = False
        return data
    except Exception as e:
        print(f"Fetch failed: {e}")
        # If we fail to fetch and cache exists, fallback to cache even if expired
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'r') as f:
                    data = json.load(f)
                    data['cached'] = True
                    data['fallback'] = True
                    data['error_message'] = str(e)
                    return data
            except:
                pass
        
        return {
            'status': 'error',
            'message': f"Failed to retrieve release notes: {str(e)}",
            'entries': []
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def api_notes():
    force = request.args.get('refresh', 'false').lower() == 'true'
    return jsonify(get_release_notes(force_refresh=force))

@app.route('/api/refresh', methods=['POST'])
def api_refresh():
    return jsonify(get_release_notes(force_refresh=True))

if __name__ == '__main__':
    # Run on port 5000 by default
    app.run(host='0.0.0.0', port=5000, debug=True)
