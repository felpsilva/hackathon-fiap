import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CriptoService } from '../../common/cripto.service';
import { AnalistasController } from './analistas.controller';
import { Usuario, UsuarioSchema } from './usuario.schema';
import { UsuariosService } from './usuarios.service';

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: Usuario.name, schema: UsuarioSchema }])],
  controllers: [AnalistasController],
  providers: [UsuariosService, CriptoService],
  exports: [UsuariosService, CriptoService],
})
export class UsuariosModule {}
