import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.product.findMany({
      include: {
        images: true,
        variants: true,
      },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        variants: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async create(dto: CreateProductDto) {
    const slug = createSlug(dto.name);

    const product = await this.prisma.product.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        isPublished: dto.isPublished,
        images: {
          create: dto.images,
        },
        variants: {
          create: dto.variants,
        },
      },
      include: {
        images: true,
        variants: true,
      },
    });

    return {
      id: product.id,
    };
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);

    return this.prisma.$transaction(async (tx) => {
      if (dto.images) {
        await tx.productImage.deleteMany({
          where: { productId: id },
        });
      }

      if (dto.variants) {
        await tx.productVariant.deleteMany({
          where: { productId: id },
        });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && {
            name: dto.name,
            slug: createSlug(dto.name),
          }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.isPublished !== undefined && {
            isPublished: dto.isPublished,
          }),
          ...(dto.images && {
            images: {
              create: dto.images.map(({ id: _id, ...image }) => image),
            },
          }),
          ...(dto.variants && {
            variants: {
              create: dto.variants.map(({ id: _id, ...variant }) => variant),
            },
          }),
        },
        include: {
          images: true,
          variants: true,
        },
      });
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    await this.prisma.product.delete({
      where: { id },
    });

    return {
      success: true,
    };
  }
}
