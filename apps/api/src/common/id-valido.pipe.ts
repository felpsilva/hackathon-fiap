import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

/** Valida que o parâmetro de rota é um ObjectId do MongoDB. */
@Injectable()
export class IdValido implements PipeTransform<string, string> {
  transform(valor: string): string {
    if (typeof valor !== 'string' || !/^[0-9a-fA-F]{24}$/.test(valor) || !isValidObjectId(valor)) {
      throw new BadRequestException('Identificador inválido.');
    }
    return valor;
  }
}
