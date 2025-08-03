import * as vscode from 'vscode';
import { SQLEngine } from './sqlEngine';

export function activate(context: vscode.ExtensionContext) {
    const disposable = vscode.commands.registerCommand('sqlLiveReload.start', () => {
        const panel = vscode.window.createWebviewPanel(
            'sqlLiveReload',
            'SQL Live Reload',
            vscode.ViewColumn.Beside,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')]
            }
        );

        const sqlEngine = new SQLEngine();
        panel.webview.html = getWebviewContent();

        panel.webview.onDidReceiveMessage(
            async message => {
                switch (message.command) {
                    case 'processSQL':
                        const result = await sqlEngine.processAllLines(message.sql);
                        panel.webview.postMessage({
                            command: 'updatePreview',
                            payload: result
                        });
                        return;
                }
            },
            undefined,
            context.subscriptions
        );

        panel.onDidDispose(() => {
            sqlEngine.dispose();
        }, null, context.subscriptions);
    });

    context.subscriptions.push(disposable);
}

function getWebviewContent(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SQL Live Reload - Prototype</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Fira+Code&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Inter', sans-serif;
            background-color: #F9FAFB; /* gray-50 */
            margin: 0;
            padding: 0;
        }
        .font-fira {
            font-family: 'Fira Code', monospace;
        }
        .container {
            display: flex;
            height: 100vh;
        }
    </style>
</head>
<body>
    <div class="container w-full bg-white flex">
        
        <!-- Left Panel: SQL Editor -->
        <div class="w-1/2 flex flex-col border-r border-gray-200">
            <div class="p-3 bg-gray-50 border-b border-gray-200">
                <h2 class="font-semibold text-gray-700">SQL Editor</h2>
            </div>
            <div class="flex-1 bg-white">
                 <textarea id="sqlInput" class="w-full h-full p-4 font-fira text-sm text-gray-800 leading-relaxed resize-none border-none outline-none"></textarea>
            </div>
        </div>

        <!-- Right Panel: Live Preview -->
        <div class="w-1/2 flex flex-col bg-gray-50">
            <div class="p-3 bg-gray-100 border-b border-gray-200">
                <h2 class="font-semibold text-gray-700">Live Preview</h2>
            </div>
            <div id="livePreview" class="flex-1 p-4 overflow-auto">
                <!-- Content will be dynamically inserted here -->
                <p class="text-gray-500">Virtual database is ready. Start typing SQL.</p>
            </div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        const sqlInput = document.getElementById('sqlInput');
        const livePreview = document.getElementById('livePreview');

        let debounceTimer;

        function processSQL() {
            vscode.postMessage({
                command: 'processSQL',
                sql: sqlInput.value
            });
        }
        
        sqlInput.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(processSQL, 1500);
        });

        sqlInput.addEventListener('keyup', (event) => {
            if (event.key === 'Enter') {
                clearTimeout(debounceTimer);
                processSQL();
            }
        });

        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'updatePreview') {
                renderPreview(message.payload);
            }
        });

        function renderPreview(payload) {
            let explorerHtml = '';
            let resultsHtml = '';
            let statusHtml = '';

            // Build Status Message (Error or Success)
            if (payload.message) {
                statusHtml = '<div class="mb-4 p-3 rounded-md bg-green-50 border border-green-200 text-sm text-green-700">' + payload.message + '</div>';
            }
            if (payload.error) {
                statusHtml = '<div class="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">' + payload.error + '</div>';
            }

            // Build Database Explorer
            if (payload.schema && Object.keys(payload.schema).length > 0) {
                explorerHtml += '<h3 class="text-sm font-semibold text-gray-600 mb-2">Database Explorer</h3>';
                explorerHtml += '<div class="space-y-1 text-sm">';
                for (const dbName in payload.schema) {
                    const tables = payload.schema[dbName];
                    explorerHtml += '<div>' +
                                        '<div class="flex items-center cursor-pointer db-header" data-db-name="' + dbName + '">' +
                                            '<span class="toggle text-gray-400 mr-2">▶</span>' +
                                            '<span class="text-gray-800 font-medium">' + dbName + '</span>' +
                                        '</div>' +
                                        '<ul class="pl-6 mt-1 text-gray-600 hidden table-list" id="tables-' + dbName + '">';
                    if (tables.length > 0) {
                        tables.forEach(table => {
                            explorerHtml += '<li>' + table + '</li>';
                        });
                    } else {
                        explorerHtml += '<li>(No tables)</li>';
                    }
                    explorerHtml += '</ul></div>';
                }
                explorerHtml += '</div>';
            }

            // Build Query Results Table
            if (payload.results && payload.results.length > 0) {
                resultsHtml += '<div class="mt-6 pt-6 border-t border-gray-200">' +
                                   '<h3 class="text-sm font-semibold text-gray-600 mb-2">Query Results</h3>' +
                                   '<div class="overflow-x-auto rounded-lg border border-gray-200 bg-white">' +
                                       '<table class="min-w-full text-sm divide-y divide-gray-200">' +
                                           '<thead class="bg-gray-50">';
                const headers = Object.keys(payload.results[0]);
                resultsHtml += '<tr>';
                headers.forEach(header => {
                    resultsHtml += '<th class="px-4 py-2 text-left font-semibold text-gray-600">' + header + '</th>';
                });
                resultsHtml += '</tr></thead><tbody class="divide-y divide-gray-200">';
                payload.results.forEach(row => {
                    resultsHtml += '<tr>';
                    headers.forEach(header => {
                        resultsHtml += '<td class="px-4 py-2 text-gray-700">' + (row[header] !== null ? row[header] : 'NULL') + '</td>';
                    });
                    resultsHtml += '</tr>';
                });
                resultsHtml += '</tbody></table></div></div>';
            }
            
            livePreview.innerHTML = statusHtml + explorerHtml + resultsHtml;

            // Add event listeners for new toggles
            document.querySelectorAll('.db-header').forEach(header => {
                header.addEventListener('click', () => {
                    const dbName = header.dataset.dbName;
                    const tableList = document.getElementById('tables-' + dbName);
                    const toggle = header.querySelector('.toggle');
                    tableList.classList.toggle('hidden');
                    toggle.classList.toggle('rotate-90');
                });
            });
        }
    </script>
</body>
</html>`;
}

export function deactivate() {}