import Database from 'better-sqlite3';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import { SQLParser, ParsedSQL } from './sqlParser';

// Defines the structure of the data sent to the UI for rendering the preview
export interface PreviewPayload {
    schema: { [dbName: string]: string[] }; // Maps database names to a list of their table names
    results?: any[]; // Holds data from a SELECT query
    error?: string; // Holds any error message to be displayed
    message?: string; // For success messages like COMMIT
}

// Defines the result of a COMMIT operation
export interface CommitResult {
    success: boolean;
    error?: string;
}

export class SQLEngine {
    // A map to hold multiple in-memory database instances, simulating a multi-DB environment
    private virtualDatabases: Map<string, Database.Database> = new Map();
    // Tracks the currently active database context (the one targeted by USE command)
    private currentDatabaseContext: string = 'main';
    // Stores the complete SQL script from the editor as an array of lines
    private sqlHistory: string[] = [];
    // Path for the real database files on commit
    private realDbBasePath: string = path.join(process.cwd(), 'sql_live_reload_output');

    constructor() {
        // Ensure the directory for real database files exists
        if (!fs.existsSync(this.realDbBasePath)) {
            fs.mkdirSync(this.realDbBasePath, { recursive: true });
        }
        // Initialize with a default 'main' database
        this.initializeDefaultDatabase();
    }

    private initializeDefaultDatabase() {
        this.virtualDatabases.clear();
        const mainDb = new Database(':memory:');
        this.virtualDatabases.set('main', mainDb);
        this.currentDatabaseContext = 'main';
    }

    /**
     * Processes the entire SQL script from the editor.
     */
    public async processAllLines(fullSql: string): Promise<PreviewPayload> {
        this.sqlHistory = fullSql.split(';').map(s => s.trim()).filter(Boolean);
        return this.rebuildAndExecute();
    }

    /**
     * Rebuilds the entire virtual database state by re-executing the history.
     */
    private async rebuildAndExecute(): Promise<PreviewPayload> {
        this.initializeDefaultDatabase();

        let lastSelectResults: any[] | undefined = undefined;
        let lastError: string | undefined = undefined;
        let message: string | undefined = undefined;

        for (const sql of this.sqlHistory) {
            const parsed = SQLParser.parse(sql);
            
            if (parsed.isDisallowed) {
                lastError = `Command not allowed: ${sql.split(' ')[0]}. This tool uses an edit-in-place workflow.`;
                break;
            }

            try {
                switch (parsed.type) {
                    case 'CREATE_DATABASE':
                        this.virtualDatabases.set(parsed.dbName!, new Database(':memory:'));
                        break;
                    case 'USE':
                        if (this.virtualDatabases.has(parsed.dbName!)) {
                            this.currentDatabaseContext = parsed.dbName!;
                        } else {
                            throw new Error(`Database '${parsed.dbName}' does not exist.`);
                        }
                        break;
                    case 'DROP_DATABASE':
                        // Logic for dropping a database would go here
                        break;
                    case 'COMMIT':
                        const commitResult = await this.commit();
                        if (commitResult.success) {
                            message = 'COMMIT successful. Changes saved to disk.';
                        } else {
                            throw new Error(commitResult.error || 'COMMIT failed due to an unknown error.');
                        }
                        break;
                    case 'STANDARD_SQL':
                        const db = this.virtualDatabases.get(this.currentDatabaseContext);
                        if (sql.trim().toUpperCase().startsWith('SELECT')) {
                            lastSelectResults = db!.prepare(sql).all();
                        } else {
                            db!.exec(sql);
                            lastSelectResults = undefined;
                        }
                        break;
                }
                 lastError = undefined;
            } catch (e: any) {
                lastError = e.message;
                break; 
            }
        }

        return {
            schema: this.getVirtualSchema(),
            results: lastSelectResults,
            error: lastError,
            message: message
        };
    }

    /**
     * Commits the current state of all virtual databases to real database files.
     */
    public async commit(): Promise<CommitResult> {
        try {
            for (const [dbName, virtualDb] of this.virtualDatabases.entries()) {
                const realDbPath = path.join(this.realDbBasePath, `${dbName}.db`);
                if (fs.existsSync(realDbPath)) {
                    fs.copyFileSync(realDbPath, `${realDbPath}.bak`);
                }
                const realDb = new Database(realDbPath);
                await virtualDb.backup(realDbPath);
                realDb.close();
            }
            return { success: true };
        } catch (e: any) {
            return { success: false, error: e.message };
        }
    }

    /**
     * Generates a schema object of all databases and their tables.
     */
    private getVirtualSchema(): { [dbName: string]: string[] } {
        const schema: { [dbName: string]: string[] } = {};
        for (const [dbName, db] of this.virtualDatabases.entries()) {
            try {
                const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
                schema[dbName] = tables.map((t: any) => t.name);
            } catch (e) {
                schema[dbName] = [];
            }
        }
        return schema;
    }

    /**
     * Cleans up all database connections when the extension is closed.
     */
    public dispose(): void {
        for (const db of this.virtualDatabases.values()) {
            db.close();
        }
    }
}