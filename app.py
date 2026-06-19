from flask import Flask, render_template, request, jsonify, url_for
import uuid
import json
import os
from datetime import datetime

app = Flask(__name__)

# In-memory storage for shared states (in production, use a database)
shared_states = {}
device_states = {
    'light': False,
    'relay1': True,
    'relay2': True
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/devices', methods=['GET'])
def get_devices():
    """Get current state of all devices"""
    return jsonify(device_states)

@app.route('/api/devices/<device_id>', methods=['POST'])
def toggle_device(device_id):
    """Toggle a specific device on/off"""
    if device_id in device_states:
        device_states[device_id] = not device_states[device_id]
        
        # Keep light and relay1 synchronized
        if device_id == 'light':
            device_states['relay1'] = device_states['light']
        elif device_id == 'relay1':
            device_states['light'] = device_states['relay1']
            
        return jsonify({
            'device': device_id,
            'state': device_states[device_id],
            'timestamp': datetime.now().isoformat()
        })
    return jsonify({'error': 'Device not found'}), 404

@app.route('/api/share', methods=['POST'])
def create_share_link():
    """Create a shareable link with current device states"""
    share_id = str(uuid.uuid4())
    shared_states[share_id] = {
        'devices': device_states.copy(),
        'created_at': datetime.now().isoformat(),
        'access_count': 0
    }
    
    share_url = url_for('shared_view', share_id=share_id, _external=True)
    return jsonify({
        'share_id': share_id,
        'share_url': share_url,
        'expires': 'Never'  # In production, implement expiration
    })

@app.route('/api/share')
def shared_view(share_id):
    """View shared device states"""
    if share_id in shared_states:
        shared_states[share_id]['access_count'] += 1
        return render_template('share.html', 
                             share_id=share_id,
                             shared_data=shared_states[share_id])
    return "Shared link not found or expired", 404

@app.route('/api/shared/<share_id>/devices', methods=['GET'])
def get_shared_devices(share_id):
    """Get shared device states"""
    if share_id in shared_states:
        return jsonify(shared_states[share_id]['devices'])
    return jsonify({'error': 'Shared link not found'}), 404

@app.route('/api/shared/<share_id>', methods=['POST'])
def toggle_shared_device(share_id, device_id):
    """Toggle device in shared view"""
    if share_id in shared_states and device_id in shared_states[share_id]['devices']:
        shared_states[share_id]['devices'][device_id] = not shared_states[share_id]['devices'][device_id]
        # Also update main state
        if device_id in device_states:
            device_states[device_id] = shared_states[share_id]['devices'][device_id]
        
        return jsonify({
            'device': device_id,
            'state': shared_states[share_id]['devices'][device_id],
            'timestamp': datetime.now().isoformat()
        })
    return jsonify({'error': 'Device or shared link not found'}), 404

# ESP8266 relay endpoints (return plain text for hardware)
@app.route('/api/devices/relay1', methods=['GET'])
def get_relay1_state():
    """Get relay1 state for ESP8266 - maps to light toggle"""
    state = device_states.get('light', False)
    device_states['relay1'] = state  # Keep relay1 in sync with light
    return "ON" if state else "OFF"

@app.route('/api/devices/relay2', methods=['GET'])
def get_relay2_state():
    """Get relay2 state for ESP8266"""
    state = device_states.get('relay2', False)
    return "ON" if state else "OFF"

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
