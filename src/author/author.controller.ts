import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { AuthorService } from './author.service.js';
import { CreateAuthorDto, UpdateAuthorDto } from './dto/author.dto.js';

@Controller('authors')
export class AuthorController {
  constructor(private readonly authorService: AuthorService) {}

  // GET /authors
  @Get()
  findAll() {
    return this.authorService.findAll();
  }

  // GET /authors/:id
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.authorService.findOne(id);
  }

  // POST /authors
  @Post()
  create(@Body() dto: CreateAuthorDto) {
    return this.authorService.create(dto);
  }

  // PATCH /authors/:id
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAuthorDto,
  ) {
    return this.authorService.update(id, dto);
  }

  // DELETE /authors/:id
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.authorService.remove(id);
  }
}
