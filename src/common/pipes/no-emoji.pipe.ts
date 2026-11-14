import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { containsEmoji } from '../validators/emoji';

// Field names shown to the user. Unknown fields fall back to "Campo \"<name>\""
const FIELD_LABELS: Record<string, string> = {
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  token: 'Token',
  role: 'Perfil',
  active: 'Status',
  phone: 'Telefone',
  birthDate: 'Data de nascimento',
  notes: 'Observações',
  search: 'Busca',
  rememberMe: 'Manter conectado',
  description: 'Descrição',
  status: 'Status',
  date: 'Data',
  startTime: 'Horário',
  read: 'Lida',
  type: 'Tipo',
};

/** Rejects emojis in any field of the body, query string or route params, at any depth. */
@Injectable()
export class NoEmojiPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (metadata.type === 'custom') return value;

    const fields = new Set<string>();
    this.collect(value, metadata.data ?? '', fields);

    if (fields.size) {
      throw new BadRequestException(
        [...fields].map((field) => `${this.label(field)} com caracteres inválidos`),
      );
    }
    return value;
  }

  /** "user.name" -> "Nome"; "tags[0]" -> "Campo \"tags\"" */
  private label(path: string): string {
    const key = path.split(/[.[]/).filter(Boolean).at(-1)?.replace(/]$/, '') ?? '';
    if (!key) return 'Valor';
    return FIELD_LABELS[key] ?? `Campo "${key}"`;
  }

  private collect(value: unknown, path: string, fields: Set<string>): void {
    if (typeof value === 'string') {
      if (containsEmoji(value)) fields.add(path);
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => this.collect(item, `${path}[${index}]`, fields));
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (containsEmoji(key)) fields.add(path ? `${path}.${key}` : key);
        this.collect(item, path ? `${path}.${key}` : key, fields);
      }
    }
  }
}
