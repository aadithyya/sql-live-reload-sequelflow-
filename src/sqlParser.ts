export interface ParsedSQL {
    type: 'CREATE_DATABASE' | 'USE' | 'DROP_DATABASE' | 'COMMIT' | 'STANDARD_SQL';
    dbName?: string;
    isDisallowed: boolean;
}

export class SQLParser {
    static parse(sql: string): ParsedSQL {
        const trimmed = sql.trim().toUpperCase();

        if (trimmed.startsWith('UPDATE') || trimmed.startsWith('ALTER')) {
            return { type: 'STANDARD_SQL', isDisallowed: true };
        }

        let match = trimmed.match(/^CREATE\s+DATABASE\s+([a-zA-Z0-9_]+)/);
        if (match) {
            return { type: 'CREATE_DATABASE', dbName: match[1].toLowerCase(), isDisallowed: false };
        }

        match = trimmed.match(/^USE\s+([a-zA-Z0-9_]+)/);
        if (match) {
            return { type: 'USE', dbName: match[1].toLowerCase(), isDisallowed: false };
        }
        
        match = trimmed.match(/^DROP\s+DATABASE\s+([a-zA-Z0-9_]+)/);
        if (match) {
            return { type: 'DROP_DATABASE', dbName: match[1].toLowerCase(), isDisallowed: false };
        }

        if (trimmed === 'COMMIT') {
            return { type: 'COMMIT', isDisallowed: false };
        }

        return { type: 'STANDARD_SQL', isDisallowed: false };
    }
}