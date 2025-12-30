/// <reference types="jest" />
import { fizzbuzz } from '../src/fizzbuzz';

describe('FizzBuzz', () => {
  test('returns the number as string for non-divisible inputs', () => {
    expect(fizzbuzz(1)).toBe('1');
    expect(fizzbuzz(2)).toBe('2');
    expect(fizzbuzz(4)).toBe('4');
    expect(fizzbuzz(7)).toBe('7');
  });

  test('returns "Fizz" for numbers divisible by 3', () => {
    expect(fizzbuzz(3)).toBe('Fizz');
    expect(fizzbuzz(6)).toBe('Fizz');
    expect(fizzbuzz(9)).toBe('Fizz');
    expect(fizzbuzz(12)).toBe('Fizz');
  });

  test('returns "Buzz" for numbers divisible by 5', () => {
    expect(fizzbuzz(5)).toBe('Buzz');
    expect(fizzbuzz(10)).toBe('Buzz');
    expect(fizzbuzz(20)).toBe('Buzz');
    expect(fizzbuzz(25)).toBe('Buzz');
  });

  test('returns "FizzBuzz" for numbers divisible by both 3 and 5', () => {
    expect(fizzbuzz(15)).toBe('FizzBuzz');
    expect(fizzbuzz(30)).toBe('FizzBuzz');
    expect(fizzbuzz(45)).toBe('FizzBuzz');
    expect(fizzbuzz(60)).toBe('FizzBuzz');
  });
});
