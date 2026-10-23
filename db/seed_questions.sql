-- ====================================================================
-- CodeDuel Seed Questions & Test Cases
-- 8 Beginner-to-Intermediate Questions with Sample, Hidden, and Benchmark Cases
-- ====================================================================

-- 1. Two Sum
WITH q1 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Two Sum',
        'Given an integer target and an array of integers, return the indices of the two numbers such that they add up to target.

Input Format:
- Line 1: An integer N (number of elements).
- Line 2: N space-separated integers representing the array.
- Line 3: An integer Target.

Output Format:
- Two space-separated indices (0-indexed) in ascending order. If multiple pairs exist, return the earliest.',
        'Easy',
        ARRAY['arrays', 'hashmap', 'two-pointers'],
        2000,
        128
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q1), '4
2 7 11 15
9', '0 1', 'sample'),
((SELECT id FROM q1), '3
3 2 4
6', '1 2', 'hidden'),
((SELECT id FROM q1), '2
3 3
6', '0 1', 'hidden'),
((SELECT id FROM q1), '1000
' || (SELECT string_agg((i*2)::text, ' ') FROM generate_series(1, 1000) i) || '
1998', '498 499', 'benchmark');

-- 2. Reverse a String
WITH q2 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Reverse a String',
        'Given a string S, output the reversed string.

Input Format:
- A single line containing string S (no spaces).

Output Format:
- The reversed string.',
        'Easy',
        ARRAY['strings', 'basics'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q2), 'hello', 'olleh', 'sample'),
((SELECT id FROM q2), 'codeduel', 'leudedoc', 'hidden'),
((SELECT id FROM q2), 'racecar', 'racecar', 'hidden'),
((SELECT id FROM q2), 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'ZYXWVUTSRQPONMLKJIHGFEDCBA9876543210zyxwvutsrqponmlkjihgfedcba', 'benchmark');

-- 3. Palindrome Number
WITH q3 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Palindrome Number',
        'Given an integer X, print "true" if X is a palindrome, and "false" otherwise. An integer is a palindrome when it reads the same forward and backward.

Input Format:
- A single integer X.

Output Format:
- "true" or "false" (lowercase without quotes).',
        'Easy',
        ARRAY['math', 'basics'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q3), '121', 'true', 'sample'),
((SELECT id FROM q3), '-121', 'false', 'hidden'),
((SELECT id FROM q3), '10', 'false', 'hidden'),
((SELECT id FROM q3), '1234567890987654321', 'true', 'benchmark');

-- 4. FizzBuzz
WITH q4 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'FizzBuzz',
        'Given an integer N, print integers from 1 to N space-separated. But for multiples of 3, print "Fizz" instead of the number, for multiples of 5, print "Buzz", and for multiples of both 3 and 5, print "FizzBuzz".

Input Format:
- A single integer N.

Output Format:
- Space-separated output from 1 to N.',
        'Easy',
        ARRAY['basics', 'logic'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q4), '5', '1 2 Fizz 4 Buzz', 'sample'),
((SELECT id FROM q4), '15', '1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz', 'hidden'),
((SELECT id FROM q4), '1', '1', 'hidden'),
((SELECT id FROM q4), '20', '1 2 Fizz 4 Buzz Fizz 7 8 Fizz Buzz 11 Fizz 13 14 FizzBuzz 16 17 Fizz 19 Buzz', 'benchmark');

-- 5. Find Maximum Element
WITH q5 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Find Maximum in Array',
        'Given an integer N followed by N space-separated integers, find and print the maximum value in the array.

Input Format:
- Line 1: An integer N.
- Line 2: N space-separated integers.

Output Format:
- The maximum integer in the array.',
        'Easy',
        ARRAY['arrays', 'basics'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q5), '5
1 8 3 9 2', '9', 'sample'),
((SELECT id FROM q5), '4
-10 -50 -3 -20', '-3', 'hidden'),
((SELECT id FROM q5), '1
42', '42', 'hidden'),
((SELECT id FROM q5), '1000
' || (SELECT string_agg(i::text, ' ') FROM generate_series(1, 1000) i), '1000', 'benchmark');

-- 6. Count Vowels
WITH q6 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Count Vowels',
        'Given a lowercase English string S, count the total number of vowels (a, e, i, o, u) in the string.

Input Format:
- A single string S containing only lowercase English letters.

Output Format:
- An integer representing the count of vowels.',
        'Easy',
        ARRAY['strings', 'basics'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q6), 'cloudcomputing', '5', 'sample'),
((SELECT id FROM q6), 'rhythm', '0', 'hidden'),
((SELECT id FROM q6), 'aeiou', '5', 'hidden'),
((SELECT id FROM q6), 'thequickbrownfoxjumpsoverthelazydog', '11', 'benchmark');

-- 7. Factorial of N
WITH q7 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Factorial of a Number',
        'Given an integer N (where 0 <= N <= 12), calculate and print its factorial (N!).
Note: 0! = 1.

Input Format:
- A single integer N.

Output Format:
- The factorial of N.',
        'Easy',
        ARRAY['math', 'recursion'],
        1000,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q7), '5', '120', 'sample'),
((SELECT id FROM q7), '0', '1', 'hidden'),
((SELECT id FROM q7), '3', '6', 'hidden'),
((SELECT id FROM q7), '12', '479001600', 'benchmark');

-- 8. Valid Parentheses
WITH q8 AS (
    INSERT INTO public.questions (title, statement, difficulty, tags, time_limit_ms, memory_limit_mb)
    VALUES (
        'Valid Parentheses',
        'Given a string S containing just the characters "(", ")", "{", "}", "[" and "]", determine if the input string is valid.
An input string is valid if open brackets are closed by the same type of brackets and in the correct order.

Input Format:
- A single string S.

Output Format:
- "true" if valid, or "false" if invalid.',
        'Medium',
        ARRAY['stack', 'strings'],
        1500,
        64
    ) RETURNING id
)
INSERT INTO public.test_cases (question_id, input, expected_output, type) VALUES
((SELECT id FROM q8), '()[]{}', 'true', 'sample'),
((SELECT id FROM q8), '(]', 'false', 'hidden'),
((SELECT id FROM q8), '([{}])', 'true', 'hidden'),
((SELECT id FROM q8), '(((((((((())))))))))', 'true', 'benchmark');
