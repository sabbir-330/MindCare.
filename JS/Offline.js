const serverUrl = new URLSearchParams(location.search).get('url') || '';

document.getElementById('address').innerHTML = `Server address: ${serverUrl}`;

document.getElementById('retryBtn').addEventListener('click', () => {
    location.href = serverUrl;
});
